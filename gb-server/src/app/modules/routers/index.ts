import { examRoutes } from "../exam/exam.route";
import { boardRoutes } from "../board/board.route";
import { bookRequestRoutes } from "../bookRequest/bookRequest.route";
import { shelfBookRoutes } from "../shelfBook/shelfBook.route";
import { tuitionRoutes } from "../tuition/tuition.route";
import express, { Router } from "express";
import { userRoutes } from "../user/user.route";
import { otpRoutes } from "../otp/otp.route";
import { authRoutes } from "../auth/auth.routes";
import { bookRoutes } from "../book/product.route";
import { orderRoutes } from "../orders/order.route";
import { paymentRoutes } from "../payments/payment.routes";
import { categoryRoutes } from "../category/category.route";
import { blogRoutes } from "../blogs/blog.route";
import { suggestionRoutes } from "../suggestion/suggestion.route";
import { uploadRoutes } from "../upload/upload.route";
import { seoRoutes } from "../seo/seo.route";
import { searchRoutes } from "../search/search.route";
import { alertRoutes } from "../alerts/alert.route";
import { bookListRoutes } from "../booklist/booklist.route";
import { curriculumRoutes } from "../curriculum/curriculum.route";
import { libraryRoutes } from "../library/library.route";
import { noticeRoutes } from "../notice/notice.route";
import { admissionRoutes } from "../admission/admission.route";

const router = Router();

const moduleRouter = [
    {
    path: '/',
    route:categoryRoutes
  },
  {
    path: "/users",
    route: userRoutes,
  },
  {
    path: "/auth",
    route: authRoutes,
  },
  {
    path: "/otp",
    route: otpRoutes,
  },
  {
    path: "/orders",
    route: orderRoutes,
  },
  {
    path: "/books",
    route: bookRoutes,
  },
  {
    path: "/payments",
    route: paymentRoutes,
  },
  {
    path: "/blogs",
    route: blogRoutes,
  },
  {
    path: "/suggestions",
    route: suggestionRoutes,
  },
  {
    path: "/uploads",
    route: uploadRoutes,
  },
  {
    path: "/seo",
    route: seoRoutes,
  },
  {
    path: "/search",
    route: searchRoutes,
  },
  {
    path: "/alerts",
    route: alertRoutes,
  },
  {
    path: "/booklists",
    route: bookListRoutes,
  },
  {
    path: "/curriculum",
    route: curriculumRoutes,
  },
  {
    path: "/library",
    route: libraryRoutes,
  },
  {
    path: "/notices",
    route: noticeRoutes,
  },
  {
    path: "/admission",
    route: admissionRoutes,
  },
  {
    path: "/tuitions",
    route: tuitionRoutes,
  },
  {
    path: "/book-requests",
    route: bookRequestRoutes,
  },
  {
    path: "/shelf-books",
    route: shelfBookRoutes,
  },
  {
    path: "/board",
    route: boardRoutes,
  },
  {
    path: "/exams",
    route: examRoutes,
  },

];

moduleRouter.forEach((route) => router.use(route.path, route.route));

export default router;
