import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import Sidebar from './KenarCubugu';
import Header from './UstBilgi';
import Overview from './GenelBakis';
import UserManagement from './KullaniciYonetimi';
import CourseManagement from './DersYonetimi';
import EnrollmentManagement from './KayitYonetimi';
import CourseContent from './DersIcerigi';
import Assignments from './Odevler';
import Exams from './Sinavlar';
import Grades from './Notlar';
import Profile from './Profil';

export default function Dashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" />;
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar isOpen={sidebarOpen} />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
        
        <main className="flex-1 overflow-y-auto p-6">
          <Routes>
            <Route path="/" element={<Overview />} />
            {user.role === 'admin' && (
              <Route path="/users" element={<UserManagement />} />
            )}
            <Route path="/courses" element={<CourseManagement />} />
            <Route path="/enrollments" element={<EnrollmentManagement />} />
            <Route path="/content" element={<CourseContent />} />
            <Route path="/assignments" element={<Assignments />} />
            <Route path="/exams" element={<Exams />} />
            <Route path="/grades" element={<Grades />} />
            <Route path="/profile" element={<Profile />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

