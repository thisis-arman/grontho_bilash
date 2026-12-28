import httpStatus from "http-status";
import { Types } from "mongoose";
import AppError from "../../errors/AppError";
import { districtBn } from "../../utils/area";
import { emailLayout, escapeHtml, sendMail } from "../../utils/mailer";
import { notifyOrderStatus } from "../../utils/whatsapp";
import { ProductModel } from "../book/product.model";
import { User } from "../user/user.model";
import { TOrder } from "./order.interface";
import { OrderModel } from "./order.model";

// The seller's side of an order. Sellers send their own books, so they need
// the buyer's name, phone and address, but only while there is a parcel to
// deal with: never before an admin confirms the order, nor after delivery.
const ADDRESS_STATUSES = ["confirmed", "shipped"];

const SALES_URL = "https://www.gronthobilash.com/user/sales";

type SavedOrder = TOrder & { _id: Types.ObjectId; createdAt: Date };

// Which of these books are files, with nothing to post.
const digitalIds = async (books: TOrder["books"]) => {
  const digital = await ProductModel.find({ _id: { $in: books.map((b) => b.book) }, productType: "Digital" }, { _id: 1 }).lean();
  return new Set(digital.map((d) => String(d._id)));
};

const getSales = async (sellerId: string) => {
  const orders = await OrderModel.find({ "books.seller": sellerId, isDeleted: false })
    .sort({ createdAt: -1 })
    .lean<SavedOrder[]>();
  const digital = await digitalIds(orders.flatMap((order) => order.books));

  return orders.map((order) => {
    const items = order.books.filter((item) => String(item.seller) === String(sellerId));
    const itemsTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const toSend = items.some((item) => !digital.has(String(item.book)));
    return {
      _id: order._id,
      orderId: order.orderId,
      createdAt: order.createdAt,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      items,
      itemsTotal,
      toSend,
      ...(toSend && ADDRESS_STATUSES.includes(order.orderStatus)
        ? {
            delivery: {
              name: order.recipientName ?? "",
              phone: order.phoneNumber,
              address: order.deliveryAddress,
              district: order.deliveryDistrict ? districtBn(order.deliveryDistrict) : "",
              note: order.comment ?? "",
              // Cash on delivery: the price of the books is still to be paid.
              cashDue: order.paymentMethod === "cod" && order.paymentStatus !== "paid" ? itemsTotal : 0,
            },
          }
        : {}),
    };
  });
};

const markSent = async (sellerId: string, orderId: string) => {
  if (!Types.ObjectId.isValid(orderId)) throw new AppError(httpStatus.BAD_REQUEST, "অর্ডারটা খুঁজে পাচ্ছি না।");
  const order = await OrderModel.findOne({ _id: orderId, "books.seller": sellerId, isDeleted: false });
  if (!order) throw new AppError(httpStatus.NOT_FOUND, "অর্ডারটা খুঁজে পাচ্ছি না।");

  // Old orders can hold several sellers' books; one cannot speak for all.
  if (order.books.some((item) => String(item.seller) !== String(sellerId))) {
    throw new AppError(httpStatus.BAD_REQUEST, "এই অর্ডারে আরও বিক্রেতার বই আছে। WhatsApp-এ আমাদের জানাও।");
  }
  const digital = await digitalIds(order.books);
  if (order.books.every((item) => digital.has(String(item.book)))) {
    throw new AppError(httpStatus.BAD_REQUEST, "ডিজিটাল বই পাঠাতে হয় না।");
  }

  // The status is part of the filter, so a second tap or an order that was
  // cancelled a moment ago changes nothing.
  const sent = await OrderModel.findOneAndUpdate(
    { _id: orderId, orderStatus: "confirmed", isDeleted: false },
    { $set: { orderStatus: "shipped" } },
    { new: true }
  );
  if (!sent) throw new AppError(httpStatus.BAD_REQUEST, "এই অর্ডার এখন পাঠানোর অবস্থায় নেই। পেজটা আবার খুলে দেখো।");
  await notifyOrderStatus(sent);
  return { _id: sent._id, orderStatus: sent.orderStatus };
};

// Tells each seller to send their printed books, or not to after all. The
// buyer's details stay on the site, behind the seller's login.
const emailSellers = async (order: TOrder, news: "send" | "stop") => {
  try {
    const digital = await digitalIds(order.books);
    const printed = order.books.filter((item) => !digital.has(String(item.book)));
    const sellers = await User.find({ _id: { $in: printed.map((item) => item.seller) }, isDeleted: false }).select("name email").lean();

    await Promise.all(
      sellers.map((seller) => {
        const books = printed.filter((item) => String(item.seller) === String(seller._id));
        const names = books.map((b) => (b.quantity > 1 ? `${b.bookTitle} (${b.quantity} কপি)` : b.bookTitle));
        const list = `<ul style="color:#1c1917;padding-left:18px;line-height:1.7;">${names.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>`;
        const p = (text: string) => `<p style="color:#44403c;line-height:1.7;">${text}</p>`;
        const mail =
          news === "send"
            ? {
                subject: `তোমার বই বিক্রি হয়েছে, এবার পাঠিয়ে দাও (${order.orderId})`,
                text: `তোমার বই বিক্রি হয়েছে: ${names.join(", ")}। প্যাক করে কুরিয়ারে দাও। ক্রেতার নাম, ফোন আর ঠিকানা এখানে: ${SALES_URL}`,
                html: emailLayout(
                  "তোমার বই বিক্রি হয়েছে",
                  `${p(`অর্ডার <b>${escapeHtml(order.orderId)}</b> কনফার্ম হয়েছে। এই বই পাঠাতে হবে:`)}${list}${p(
                    "ভালো করে প্যাক করে কুরিয়ারে দাও। তারপর “আমার বিক্রি” পেজে “পাঠিয়ে দিয়েছি” চাপো।"
                  )}<p style="margin:24px 0;"><a href="${SALES_URL}" style="background:#f59e0b;color:#1c1917;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold;">ক্রেতার ঠিকানা দেখো</a></p>`
                ),
              }
            : {
                subject: `অর্ডার বাতিল, বই পাঠিও না (${order.orderId})`,
                text: `অর্ডার ${order.orderId} বাতিল হয়েছে, তাই এই বই পাঠাতে হবে না: ${names.join(", ")}। পাঠিয়ে দিয়ে থাকলে এই ইমেইলের উত্তরে জানাও।`,
                html: emailLayout(
                  "অর্ডার বাতিল হয়েছে, বই পাঠিও না",
                  `${p(`অর্ডার <b>${escapeHtml(order.orderId)}</b> বাতিল হয়েছে। এই বই আর পাঠাতে হবে না:`)}${list}${p("এর মধ্যে পাঠিয়ে দিয়ে থাকলে এই ইমেইলের উত্তরে জানাও।")}`
                ),
              };
        return sendMail({ to: seller.email, ...mail });
      })
    );
  } catch (error) {
    // The order is already saved; a mail problem must not undo that.
    console.error("Seller email failed:", (error as Error).message);
  }
};

export const orderSellerService = { getSales, markSent, emailSellers };
