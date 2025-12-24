import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { 
  GraduationCap, 
  Home, 
  Users, 
  BookOpen, 
  UserPlus, 
  FileText, 
  ClipboardList, 
  FileCheck, 
  Award 
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
}

export default function Sidebar({ isOpen }: SidebarProps) {
  const { user } = useAuth();

  const navItems = [
    { path: '/', icon: Home, label: 'Genel Bakış', roles: ['admin', 'teacher', 'student'] },
    { path: '/users', icon: Users, label: 'Kullanıcı Yönetimi', roles: ['admin'] },
    { path: '/courses', icon: BookOpen, label: 'Dersler', roles: ['admin', 'teacher', 'student'] },
    { path: '/enrollments', icon: UserPlus, label: 'Kayıt İşlemleri', roles: ['admin', 'teacher', 'student'] },
    { path: '/content', icon: FileText, label: 'Ders İçerikleri', roles: ['admin', 'teacher', 'student'] },
    { path: '/assignments', icon: ClipboardList, label: 'Ödevler', roles: ['admin', 'teacher', 'student'] },
    { path: '/exams', icon: FileCheck, label: 'Sınavlar', roles: ['admin', 'teacher', 'student'] },
    { path: '/grades', icon: Award, label: 'Notlar', roles: ['admin', 'teacher', 'student'] },
  ];

  const filteredNavItems = navItems.filter(item => 
    item.roles.includes(user?.role || '')
  );

  return (
    <aside
      className={`${
        isOpen ? 'w-64' : 'w-0'
      } bg-white border-r border-gray-200 transition-all duration-300 overflow-hidden`}
    >
      <div className="p-6">
        <div className="flex items-center gap-3 mb-8">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="text-gray-900">LMS Platform</p>
          </div>
        </div>

        <nav className="space-y-2">
          {filteredNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-600'
                    : 'text-gray-700 hover:bg-gray-50'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  );
}

