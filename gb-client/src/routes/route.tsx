import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import MainLayout from "../components/layouts/MainLayout";
import Home from "../pages/home/Home";
import { routeGenerator } from "../utils/routeGenerator";
import { userPaths } from "./user.route";
import { adminPaths } from "./admin.route";
import PrivateRoute from "../components/layouts/PrivateRoute";
import NotFound from "../pages/404/NotFound";
import RouteError from "../pages/404/RouteError";
import { PageMeta, staticMeta } from "../utils/usePageMeta";
import Loader from "../components/ui/Loader";

// Only the home page and the layout are in the first download; every other
// page loads when it is first visited, so visitors don't pay for the
// dashboard, editors, tools and checkout before they need them.
const Login = lazy(() => import("../pages/login/Login"));
const SignUp = lazy(() => import("../pages/signup/SignUp"));
const Dashboard = lazy(() => import("../components/layouts/Dashboard"));
const Products = lazy(() => import("../pages/books/Shop"));
const BookDetails = lazy(() => import("../pages/books/ProductDetails"));
const Cart = lazy(() => import("../pages/cart/Cart"));
const OrderSuccess = lazy(() => import("../pages/cart/OrderSuccess"));
const ForgotPassword = lazy(() => import("../pages/login/ForgotPassword"));
const ExamSuggestions = lazy(() => import("../pages/suggestions/ExamSuggestions"));
const CgpaCalculator = lazy(() => import("../pages/tools/cgpa-calculator/CgpaCalculator"));
const ToolsLayout = lazy(() => import("../pages/tools/ToolsLayout"));
const ToolsHub = lazy(() => import("../pages/tools/ToolsHub"));
const TargetCgpa = lazy(() => import("../pages/tools/TargetCgpa"));
const AttendanceCalculator = lazy(() => import("../pages/tools/AttendanceCalculator"));
const FocusTimer = lazy(() => import("../pages/tools/FocusTimer"));
const FAQ = lazy(() => import("../pages/faq/FAQ"));
const ContactUs = lazy(() => import("../pages/contact/ContactUs"));
const AboutUs = lazy(() => import("../pages/about/AboutUs"));
const PrivacyPolicy = lazy(() => import("../pages/privacypolicy/PrivacyPolicy"));
const EmailOff = lazy(() => import("../pages/email-off/EmailOff"));
const TermsOfUse = lazy(() => import("../pages/Terms/TermsOfUse"));
const Careers = lazy(() => import("../pages/careers/Careers"));
const BlogList = lazy(() => import("../pages/blog/BlogList"));
const BlogPost = lazy(() => import("../pages/blog/BlogPost"));
const SuggestionList = lazy(() => import("../pages/suggestions/SuggestionList"));
const SuggestionDetail = lazy(() => import("../pages/suggestions/SuggestionDetail"));
const BlogEditor = lazy(() => import("../pages/dashboard/adminDashboard/content/BlogEditor"));
const SuggestionEditor = lazy(() => import("../pages/dashboard/adminDashboard/content/SuggestionEditor"));
const BookListEditor = lazy(() => import("../pages/dashboard/adminDashboard/content/BookListEditor"));
const BookListFinder = lazy(() => import("../pages/booklists/BookListFinder"));
const BookListDetail = lazy(() => import("../pages/booklists/BookListDetail"));
const NoticeList = lazy(() => import("../pages/notices/NoticeList"));
const JobList = lazy(() => import("../pages/jobs/JobList"));
const JobDetail = lazy(() => import("../pages/jobs/JobDetail"));
const RequestList = lazy(() => import("../pages/bookRequests/RequestList"));
const RequestDetail = lazy(() => import("../pages/bookRequests/RequestDetail"));
const RequestForm = lazy(() => import("../pages/bookRequests/RequestForm"));
const Bookshelf = lazy(() => import("../pages/bookshelf/Bookshelf"));
const TuitionList = lazy(() => import("../pages/tuitions/TuitionList"));
const TuitionDetail = lazy(() => import("../pages/tuitions/TuitionDetail"));
const TuitionForm = lazy(() => import("../pages/tuitions/TuitionForm"));
const Applicants = lazy(() => import("../pages/tuitions/Applicants"));
const TutorProfileForm = lazy(() => import("../pages/tuitions/TutorProfileForm"));
const HscIct = lazy(() => import("../pages/chapters/HscIct"));
const ExamHub = lazy(() => import("../pages/exams/ExamHub"));
const ExamPractice = lazy(() => import("../pages/exams/ExamPractice"));
const ExamTest = lazy(() => import("../pages/exams/ExamTest"));
const ExamMistakes = lazy(() => import("../pages/exams/ExamMistakes"));
const CourseCatalog = lazy(() => import("../pages/courses/CourseCatalog"));
const DepartmentCourses = lazy(() => import("../pages/courses/DepartmentCourses"));
const CourseDetail = lazy(() => import("../pages/courses/CourseDetail"));
const CurriculumEditor = lazy(() => import("../pages/dashboard/adminDashboard/content/CurriculumEditor"));
const AdmissionEligibility = lazy(() => import("../pages/tools/admission/AdmissionEligibility"));
const GpaCalculator = lazy(() => import("../pages/tools/GpaCalculator"));
const GradeConverter = lazy(() => import("../pages/tools/GradeConverter"));
const AgeCalculator = lazy(() => import("../pages/tools/AgeCalculator"));
const Reader = lazy(() => import("../pages/library/Reader"));


const pageFallback = <Loader delay={250} />;
const lazyPage = (page: JSX.Element) => <Suspense fallback={pageFallback}>{page}</Suspense>;

const fixed = (path: Parameters<typeof staticMeta>[0]) => {
    const [title, description] = staticMeta(path);
    return { title, description };
};

const router = createBrowserRouter([
    {
        path: "/",
        element: <MainLayout />,
        errorElement: <RouteError />,
        children: [
            {
                index: true,
                element: <Home />
            },
            {
                path: '/blogs',
                element: <BlogList />
            },
            {
                path: '/blogs/:slug',
                element: <BlogPost />
            },
            {
                path: '/suggestions',
                element: <SuggestionList />
            },
            {
                path: '/suggestions/:slug',
                element: <SuggestionDetail />
            },
            {
                path: '/questions',
                element: <SuggestionList kind="question" />
            },
            {
                path: '/questions/:slug',
                element: <SuggestionDetail kind="question" />
            },
            {
                path: '/booklists',
                element: <BookListFinder />
            },
            {
                path: '/booklists/:slug',
                element: <BookListDetail />
            },
            {
                path: '/notices',
                element: <NoticeList />
            },
            {
                path: '/jobs',
                element: <JobList />
            },
            {
                path: '/jobs/:id',
                element: <JobDetail />
            },
            {
                path: '/book-requests',
                element: <RequestList />
            },
            {
                path: '/book-requests/new',
                element: <PrivateRoute><RequestForm /></PrivateRoute>
            },
            {
                path: '/book-requests/:id',
                element: <RequestDetail />
            },
            {
                path: '/book-requests/:id/edit',
                element: <PrivateRoute><RequestForm /></PrivateRoute>
            },
            {
                path: '/bookshelf',
                element: <Bookshelf />
            },
            {
                path: '/tuitions',
                element: <TuitionList />
            },
            {
                path: '/tuitions/new',
                element: <PrivateRoute><TuitionForm /></PrivateRoute>
            },
            {
                path: '/tuitions/:id',
                element: <TuitionDetail />
            },
            {
                path: '/tuitions/:id/edit',
                element: <PrivateRoute><TuitionForm /></PrivateRoute>
            },
            {
                path: '/exams',
                element: <ExamHub />
            },
            {
                path: '/exams/mistakes',
                element: <PrivateRoute><ExamMistakes /></PrivateRoute>
            },
            {
                path: '/exams/:slug',
                element: <ExamPractice />
            },
            {
                path: '/exams/:slug/test',
                element: <ExamTest />
            },
            {
                path: '/chapters/hsc-ict',
                element: <HscIct />
            },
            {
                path: '/courses',
                element: <CourseCatalog />
            },
            {
                path: '/courses/:slug',
                element: <DepartmentCourses />
            },
            {
                path: '/courses/:slug/:code',
                element: <CourseDetail />
            },
            {
                path: '/careers',
                element: <><PageMeta {...fixed("/careers")} /><Careers /></>
            },
            {
                path: '/email-off',
                element: <><PageMeta title="মেইল বন্ধ করো" noindex /><EmailOff /></>
            },
            {
                path: '/terms',
                element: <><PageMeta {...fixed("/terms")} /><TermsOfUse /></>
            },
            {
                path: '/privacy',
                element: <><PageMeta {...fixed("/privacy")} /><PrivacyPolicy /></>
            },
            {
                path: '/faq',
                element: <FAQ />
            },
            {
                path: '/about',
                element: <AboutUs />
            },
            {
                path: '/contact',
                element: <ContactUs />
            },

            {
                path: '/books',
                element: <Products />
            },
            {
                path: '/products/:slug',
                element: <BookDetails />
            },
            // The bag is open to guests; placing the order asks them to log in.
            {
                path: '/cart',
                element: <Cart />
            },
            {
                path: '/checkout/success',
                element: <PrivateRoute>
                    <OrderSuccess />
                </PrivateRoute>
            },
            // Checkout happens on the cart page; these old URLs just forward there.
            {
                path: '/checkout',
                element: <Navigate to="/cart" replace />
            },
            {
                path: '/checkout/payment',
                element: <Navigate to="/cart" replace />
            },
            {
                path: '/exam-suggestions',
                element: <><PageMeta {...fixed("/exam-suggestions")} /><ExamSuggestions /></>
            },
            {
                path: '/tools',
                element: <ToolsLayout />,
                children: [
                    { index: true, element: <ToolsHub /> },
                    { path: 'admission-eligibility', element: <AdmissionEligibility /> },
                    { path: 'cgpa-calculator', element: <CgpaCalculator /> },
                    { path: 'target-cgpa', element: <TargetCgpa /> },
                    { path: 'attendance', element: <AttendanceCalculator /> },
                    { path: 'focus-timer', element: <FocusTimer /> },
                    { path: 'gpa-calculator', element: <GpaCalculator /> },
                    { path: 'grade-converter', element: <GradeConverter /> },
                    { path: 'age-calculator', element: <AgeCalculator /> },
                ]
            }
        ]
    },
    {
        path: "*",
        element: <><PageMeta title="পেজটা পাওয়া যায়নি" noindex /><NotFound /></>
    },
    // Full-screen reader for a bought digital book (no site header).
    {
        path: '/read/:productId',
        errorElement: <RouteError />,
        element: <PrivateRoute>
            {lazyPage(<Reader />)}
        </PrivateRoute>,
    },
    {
        path: '/user',
        errorElement: <RouteError />,
        element: <PrivateRoute>
            {lazyPage(<Dashboard />)}
        </PrivateRoute>,
        children: [
            { index: true, element: <Navigate to="/user/dashboard" replace /> },
            ...routeGenerator(userPaths),
            { path: 'tuitions/:id', element: <Applicants /> },
            { path: 'tutor-profile', element: <TutorProfileForm /> },
            // "History" was replaced by the Sales page.
            { path: 'history', element: <Navigate to="/user/sales" replace /> },
        ]
    },
    {
        path: '/admin',
        errorElement: <RouteError />,
        element: <PrivateRoute roles={["admin", "superAdmin"]}>
            {lazyPage(<Dashboard />)}
        </PrivateRoute>,
        children: [
            { index: true, element: <Navigate to="/admin/dashboard" replace /> },
            ...routeGenerator(adminPaths),
            // Editors are reached from the Blog / Suggestions lists, not the menu.
            { path: 'blogs/new', element: <BlogEditor /> },
            { path: 'blogs/:id/edit', element: <BlogEditor /> },
            { path: 'suggestions/new', element: <SuggestionEditor /> },
            { path: 'suggestions/:id/edit', element: <SuggestionEditor /> },
            { path: 'questions/new', element: <SuggestionEditor kind="question" /> },
            { path: 'questions/:id/edit', element: <SuggestionEditor kind="question" /> },
            { path: 'booklists/new', element: <BookListEditor /> },
            { path: 'booklists/:id/edit', element: <BookListEditor /> },
            { path: 'curriculum/new', element: <CurriculumEditor /> },
            { path: 'curriculum/:id/edit', element: <CurriculumEditor /> },
        ]
    },
    {
        path: '/login',
        element: <><PageMeta title="লগইন" noindex />{lazyPage(<Login />)}</>
    },
    {
        path: '/forgot-password',
        element: <><PageMeta title="পাসওয়ার্ড রিসেট" noindex />{lazyPage(<ForgotPassword />)}</>
    },
    {
        path: '/signup',
        element: <><PageMeta title="অ্যাকাউন্ট খোলো" noindex />{lazyPage(<SignUp />)}</>
    }
]);


export default router;