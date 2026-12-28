import {
  LayoutDashboard,
  PlusSquare,
  BookOpen,
  ShoppingBag,
  HandCoins,
  UserCircle,
  BellRing,
  Library,
  Presentation,
  BookPlus
} from "lucide-react";
import { lazy } from "react";
import type { DashboardPath } from "./admin.route";

// Dashboard pages are only needed after login, so they load on demand
// instead of being part of the first download every visitor makes.
const MyOrders = lazy(() => import("../pages/dashboard/userDashboard/MyOrders"));
const MyProducts = lazy(() => import("../pages/dashboard/userDashboard/MyProducts"));
const MySales = lazy(() => import("../pages/dashboard/userDashboard/MySales"));
const UserDashboard = lazy(() => import("../pages/dashboard/userDashboard/UserDashboard"));
const ProfilePage = lazy(() => import("../pages/dashboard/ProfilePage"));
const ListProduct = lazy(() => import("../pages/books/ListProduct"));
const MyAlerts = lazy(() => import("../pages/dashboard/userDashboard/MyAlerts"));
const MyTuitions = lazy(() => import("../pages/tuitions/MyTuitions"));
const MyRequests = lazy(() => import("../pages/bookRequests/MyRequests"));
const MyLibrary = lazy(() => import("../pages/library/MyLibrary"));

// The first four entries are the ones shown in the phone tab bar.
export const userPaths: DashboardPath[] = [
    {
        name: "আমার বোর্ড",
        shortName: "বোর্ড",
        path: "dashboard",
        icon: <LayoutDashboard size={18} />,
        element: <UserDashboard />,
    },
    {
        name: "আমার বই",
        shortName: "আমার বই",
        path: "my-products",
        icon: <BookOpen size={18} />,
        element: <MyProducts />,
    },
    {
        name: "আমার অর্ডার",
        shortName: "অর্ডার",
        path: "my-orders",
        icon: <ShoppingBag size={18} />,
        element: <MyOrders />,
    },
    {
        name: "বই বিক্রি করো",
        shortName: "বিক্রি করো",
        path: "add-product",
        icon: <PlusSquare size={18} />,
        element: <ListProduct />,
    },
    {
        name: "আমার লাইব্রেরি",
        shortName: "লাইব্রেরি",
        path: "library",
        icon: <Library size={18} />,
        element: <MyLibrary />,
    },
    {
        name: "আমার বিক্রি",
        shortName: "বিক্রি",
        path: "sales",
        icon: <HandCoins size={18} />,
        element: <MySales />,
    },
    {
        name: "আমার টিউশনি",
        shortName: "টিউশনি",
        path: "tuitions",
        icon: <Presentation size={18} />,
        element: <MyTuitions />,
    },
    {
        name: "আমার চাওয়া বই",
        shortName: "বই চাই",
        path: "book-requests",
        icon: <BookPlus size={18} />,
        element: <MyRequests />,
    },
    {
        name: "যে বই খুঁজছি",
        shortName: "খোঁজ",
        path: "my-alerts",
        icon: <BellRing size={18} />,
        element: <MyAlerts />,
    },
    {
        name: "প্রোফাইল",
        path: "user-profile",
        icon: <UserCircle size={18} />,
        element: <ProfilePage />,
    },
];
