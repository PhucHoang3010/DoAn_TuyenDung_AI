import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

import Home from "./pages/Home.jsx";
import Jobs from "./pages/Jobs.jsx";
import JobDetail from "./pages/JobDetail.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Account from "./pages/Account.jsx";
import NotFound from "./pages/NotFound.jsx";

import CandidateDashboard from "./pages/candidate/CandidateDashboard.jsx";
import CVDetail from "./pages/candidate/CVDetail.jsx";
import MyApplications from "./pages/candidate/MyApplications.jsx";

import RecruiterDashboard from "./pages/recruiter/RecruiterDashboard.jsx";
import JobForm from "./pages/recruiter/JobForm.jsx";
import RecruiterJobDetail from "./pages/recruiter/RecruiterJobDetail.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="jobs/:id" element={<JobDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        <Route element={<ProtectedRoute roles={["candidate", "recruiter"]} />}>
          <Route path="account" element={<Account />} />
        </Route>

        <Route path="candidate" element={<ProtectedRoute roles={["candidate"]} />}>
          <Route index element={<CandidateDashboard />} />
          <Route path="cvs/:id" element={<CVDetail />} />
          <Route path="applications" element={<MyApplications />} />
        </Route>

        <Route path="recruiter" element={<ProtectedRoute roles={["recruiter"]} />}>
          <Route index element={<RecruiterDashboard />} />
          <Route path="jobs/new" element={<JobForm />} />
          <Route path="jobs/:id" element={<RecruiterJobDetail />} />
          <Route path="jobs/:id/edit" element={<JobForm />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
