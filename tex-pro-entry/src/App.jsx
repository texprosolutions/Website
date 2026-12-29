import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import ProtectedRoute from '@/components/ProtectedRoute';
import { AuthProvider } from '@/lib/AuthContext';
import ScrollToTop from './components/ScrollToTop';
// Add page imports here
import Home from '@/pages/Home';
import Services from '@/pages/Services';
import Quote from '@/pages/Quote';
import Contact from '@/pages/Contact';
import About from '@/pages/About';
import Gallery from '@/pages/Gallery';
import Emergency from '@/pages/Emergency';
import Portal from '@/pages/Portal';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import GalleryAdmin from '@/pages/GalleryAdmin';
import PortalAdmin from '@/pages/PortalAdmin';

const WebsiteRoutes = () => (
    <Routes>
    {/* Add your page Route elements here */}
    <Route path="/" element={<Home />} />
    <Route path="/services" element={<Services />} />
    <Route path="/quote" element={<Quote />} />
    <Route path="/contact" element={<Contact />} />
    <Route path="/about" element={<About />} />
    <Route path="/gallery" element={<Gallery />} />
    <Route path="/emergency" element={<Emergency />} />
    <Route path="/portal" element={<Portal />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route element={<ProtectedRoute />}>
      <Route path="/gallery-admin" element={<GalleryAdmin />} />
      <Route path="/portal-admin" element={<PortalAdmin />} />
    </Route>
    <Route path="*" element={<PageNotFound />} />
    </Routes>
);


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <WebsiteRoutes />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
