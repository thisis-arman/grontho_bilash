import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import "@testing-library/jest-dom";
import ListProduct from "./ListProduct";

const create = vi.fn();

vi.mock("../../redux/hooks", () => ({ useAppSelector: vi.fn(() => "token") }));
vi.mock("../../redux/features/book/bookApi", () => ({ useCreateProductMutation: vi.fn(() => [create, { isLoading: false }]) }));
vi.mock("../../redux/features/content/contentApi", () => ({ useGetUploadSignatureMutation: vi.fn(() => [vi.fn(), { isLoading: false }]) }));
vi.mock("../../redux/features/bookRequest/bookRequestApi", () => ({
  useGetBookRequestQuery: vi.fn((id: string) => ({
    data: id ? { data: { _id: id, title: "Higher Math 2nd Paper", author: "", maxPrice: 250, people: 3, area: { district: "Chattogram" }, open: true } } : undefined,
  })),
}));
vi.mock("../../redux/features/hub/hubApi", () => ({
  useGetCurriculaQuery: vi.fn(() => ({
    data: { data: [{ _id: "c1", slug: "nu-honours-bba-accounting", program: "BBA", department: "Accounting", years: [{ year: 1 }] }] },
    isLoading: false,
  })),
  useGetCurriculumQuery: vi.fn(() => ({ data: undefined, isFetching: false })),
}));

window.scrollTo = vi.fn() as never;
Element.prototype.scrollIntoView = vi.fn();

const PHOTO = "https://example.com/cover.webp";
const show = (draft: object = {}, url = "/") => {
  sessionStorage.setItem("gb_sell_draft", JSON.stringify(draft));
  return render(<MemoryRouter initialEntries={[url]}><ListProduct /></MemoryRouter>);
};
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));

const BOOK = { images: [PHOTO], title: "হিসাববিজ্ঞান গাইড", category: "Fiction" };
const AREA = { division: "Chattogram", district: "Chattogram", upazila: "Hathazari" };

describe("Sell a book", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    create.mockReset();
    create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { slug: "book-1" } }) });
  });

  it("names what is missing and stays on the first step", () => {
    show();
    press("পরের ধাপ");
    expect(screen.getByText("অন্তত একটা ছবি দাও।")).toBeInTheDocument();
    expect(screen.getByText("বইয়ের নাম লেখো।")).toBeInTheDocument();
    expect(screen.queryByLabelText(/কত টাকায়/)).not.toBeInTheDocument();
  });

  it("fills in the book someone asked for, but keeps a half-written post", () => {
    show({}, "/?request=r1");
    expect(screen.getByLabelText(/বইয়ের নাম/)).toHaveValue("Higher Math 2nd Paper");
    expect(screen.getByText(/৩ জনের লাগবে/)).toBeInTheDocument();
    cleanup();
    show(BOOK, "/?request=r1");
    expect(screen.getByLabelText(/বইয়ের নাম/)).toHaveValue(BOOK.title);
    press("এই নামটা বসাও");
    expect(screen.getByLabelText(/বইয়ের নাম/)).toHaveValue("Higher Math 2nd Paper");
  });

  it("moves on when the first step is filled, without needing an author", () => {
    show(BOOK);
    press("পরের ধাপ");
    expect(screen.getByLabelText(/কত টাকায়/)).toBeInTheDocument();
  });

  it("never picks a condition for the seller", () => {
    show(BOOK);
    press("পরের ধাপ");
    press("পরের ধাপ");
    expect(screen.getByText("বইটা কেমন আছে, বলো।")).toBeInTheDocument();
  });

  it("asks for a file, not a place, when it is digital", () => {
    show({ ...BOOK, productType: "Digital" });
    press("পরের ধাপ");
    expect(screen.getByText("ফাইল আপলোড করো")).toBeInTheDocument();
    expect(screen.queryByText("বইটা কোথায় আছে?")).not.toBeInTheDocument();
  });

  it("offers the course list only for study categories", () => {
    show();
    expect(screen.queryByLabelText(/প্রোগ্রাম/)).not.toBeInTheDocument();
    type(/কোন ধরনের বই/, "Study Materials");
    expect(screen.getByLabelText(/প্রোগ্রাম/)).toBeInTheDocument();
  });

  it("posts what was typed, reads Bangla digits, and leaves blanks out", async () => {
    show({ ...BOOK, area: AREA, village: "ফতেয়াবাদ" });
    press("পরের ধাপ");
    press("পুরনো");
    type(/বই নিয়ে/, "এক বছর পড়েছি, দাগ আছে");
    type(/কত টাকায়/, "১,২৫০");
    type(/নতুন কিনলে/, "২০০০");
    press("পরের ধাপ");
    expect(create).not.toHaveBeenCalled();
    press("পোস্ট করো");
    await waitFor(() => expect(screen.getByText("পোস্ট হয়ে গেছে")).toBeInTheDocument());
    const sent = create.mock.calls[0][0];
    expect(sent.price).toEqual({ basePrice: 1250, isNegotiable: false, discountPrice: 2000 });
    expect(sent.condition).toBe("Used");
    expect(sent.inventory).toEqual({ quantity: 1 });
    expect(sent.area).toEqual(AREA);
    expect(sent.bookMetadata).toEqual({});
  });
});
