import {
  LayoutDashboard,
  Users,
  BookOpen,
  BookPlus,
  LibraryBig,
  ShoppingBag,
  UserCircle,
  ClipboardCheck,
  Newspaper,
  NotebookPen,
  FileQuestion,
  ListChecks,
  SearchCheck,
  GraduationCap,
  BellRing,
  School,
  Presentation,
} from "lucide-react";
import { lazy } from "react";

// Loaded on demand; see user.route.tsx.
const AdminDashboard = lazy(() => import("../pages/dashboard/adminDashboard/AdminDashboard"));
const OrderManagement = lazy(() => import("../pages/dashboard/adminDashboard/OrderManagement"));
const ProductManagement = lazy(() => import("../pages/dashboard/adminDashboard/ProductManagement"));
const UserManagement = lazy(() => import("../pages/dashboard/adminDashboard/UserManagement"));
const ProfilePage = lazy(() => import("../pages/dashboard/ProfilePage"));
const BlogAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/BlogAdmin"));
const SuggestionAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/SuggestionAdmin"));
const QuestionAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/QuestionAdmin"));
const BookListAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/BookListAdmin"));
const SearchInsights = lazy(() => import("../pages/dashboard/adminDashboard/SearchInsights"));
const AdmissionAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/AdmissionAdmin"));
const NoticeAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/NoticeAdmin"));
const ShelfBookAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/ShelfBookAdmin"));
const ExamAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/ExamAdmin"));
const BookRequestAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/BookRequestAdmin"));
const TuitionAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/TuitionAdmin"));
const CurriculumAdmin = lazy(() => import("../pages/dashboard/adminDashboard/content/CurriculumAdmin"));

export interface DashboardPath {
  name: string;
  // Shorter label for the phone tab bar.
  shortName?: string;
  path: string;
  // Heading above it in the sidebar.
  group?: string;
  // Shown in the phone tab bar.
  inTabBar?: boolean;
  icon: JSX.Element;
  element: JSX.Element;
}

export const adminPaths: DashboardPath[] = [
  { name: "Overview", path: "dashboard", icon: <LayoutDashboard size={18} />, element: <AdminDashboard />, inTabBar: true },
  { group: "Shop", name: "Orders", path: "order-management", icon: <ShoppingBag size={18} />, element: <OrderManagement />, inTabBar: true },
  { group: "Shop", name: "Products", path: "product-management", icon: <BookOpen size={18} />, element: <ProductManagement />, inTabBar: true },
  { group: "Shop", name: "Search insights", path: "search-insights", icon: <SearchCheck size={18} />, element: <SearchInsights /> },
  { group: "Students", name: "Users", path: "user-management", icon: <Users size={18} />, element: <UserManagement /> },
  { group: "Students", name: "Notices", path: "notices", icon: <BellRing size={18} />, element: <NoticeAdmin />, inTabBar: true },
  { group: "Students", name: "Tuitions", path: "tuitions", icon: <Presentation size={18} />, element: <TuitionAdmin /> },
  { group: "Students", name: "Book requests", path: "book-requests", icon: <BookPlus size={18} />, element: <BookRequestAdmin /> },
  { group: "Students", name: "Bookshelf books", path: "shelf-books", icon: <LibraryBig size={18} />, element: <ShelfBookAdmin /> },
  { group: "Students", name: "Admission rules", path: "admission", icon: <School size={18} />, element: <AdmissionAdmin /> },
  { group: "Content", name: "Blog", path: "blogs", icon: <Newspaper size={18} />, element: <BlogAdmin /> },
  { group: "Content", name: "Job exams", path: "exams", icon: <ClipboardCheck size={18} />, element: <ExamAdmin /> },
  { group: "Content", name: "Suggestions", path: "suggestions", icon: <NotebookPen size={18} />, element: <SuggestionAdmin /> },
  { group: "Content", name: "Question bank", path: "questions", icon: <FileQuestion size={18} />, element: <QuestionAdmin /> },
  { group: "Content", name: "Courses & syllabus", path: "curriculum", icon: <GraduationCap size={18} />, element: <CurriculumAdmin /> },
  { group: "Content", name: "Book lists", path: "booklists", icon: <ListChecks size={18} />, element: <BookListAdmin /> },
  { group: "Account", name: "Profile", path: "admin-profile", icon: <UserCircle size={18} />, element: <ProfilePage /> },
];
