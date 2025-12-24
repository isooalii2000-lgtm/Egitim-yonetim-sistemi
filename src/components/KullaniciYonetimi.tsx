import React, { useState, useEffect } from 'react';
import { useAuth, User, UserRole } from '../context/KimlikDogrulamaBaglami';
import { Search, Plus, Edit2, Trash2, Eye, UserCheck, UserX, Loader2, KeyRound } from 'lucide-react';
import { usersApi } from '../services/api-servisi';

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [showModal, setShowModal] = useState(false);
  const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);
  const [resetPasswordUser, setResetPasswordUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  
  // Form state for new student
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [newStudentPassword, setNewStudentPassword] = useState('');

  const [users, setUsers] = useState<User[]>([]);

  // Fetch users from API
  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await usersApi.getAll();
      if (result.success && result.data) {
        // API returns users directly in data array
        const usersData = Array.isArray(result.data) 
          ? result.data 
          : (typeof result.data === 'object' && result.data !== null && 'users' in result.data 
              ? (result.data as { users: User[] }).users 
              : []);
        setUsers(usersData);
      } else {
        setError(result.message || 'Kullanıcılar yüklenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      fetchUsers();
    }
  }, [currentUser]);

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) || user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = selectedRole === 'all' || user.role === selectedRole;
    return matchesSearch && matchesRole;
  });

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await usersApi.create({
        name: newStudentName,
        email: newStudentEmail,
        password: newStudentPassword,
        role: 'student'
      });

      if (result.success) {
        // Reset form and close modal
        setNewStudentName('');
        setNewStudentEmail('');
        setNewStudentPassword('');
        setShowModal(false);
        // Refresh user list
        fetchUsers();
        setSuccessMessage('Öğrenci başarıyla eklendi');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(result.message || 'Öğrenci eklenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    try {
      const result = await usersApi.update(userId, { role: newRole });
      if (result.success) {
        setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u));
      } else {
        setError(result.message || 'Rol güncellenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    }
  };

  const handleStatusToggle = async (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;
    
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      const result = await usersApi.update(userId, { status: newStatus });
      if (result.success) {
        setUsers(users.map(u => 
          u.id === userId 
            ? { ...u, status: newStatus } 
            : u
        ));
      } else {
        setError(result.message || 'Durum güncellenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (confirm('Bu kullanıcıyı silmek istediğinizden emin misiniz?')) {
      try {
        const result = await usersApi.delete(userId);
        if (result.success) {
          setUsers(users.filter(u => u.id !== userId));
          setSuccessMessage('Kullanıcı başarıyla silindi');
          setTimeout(() => setSuccessMessage(null), 3000);
        } else {
          setError(result.message || 'Kullanıcı silinemedi');
        }
      } catch (err) {
        setError('Sunucu hatası oluştu');
      }
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUser) return;
    
    setSubmitting(true);
    setError(null);
    
    try {
      const result = await usersApi.resetPassword(resetPasswordUser.id, newPassword);
      if (result.success) {
        setSuccessMessage(`${resetPasswordUser.name} kullanıcısının şifresi başarıyla sıfırlandı`);
        setShowResetPasswordModal(false);
        setResetPasswordUser(null);
        setNewPassword('');
        // Clear success message after 3 seconds
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(result.message || 'Şifre sıfırlanamadı');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const getRoleBadge = (role: UserRole) => {
    const badges = {
      admin: 'bg-purple-100 text-purple-700',
      teacher: 'bg-blue-100 text-blue-700',
      student: 'bg-green-100 text-green-700',
    };
    return badges[role];
  };

  const getRoleLabel = (role: UserRole) => {
    const labels = {
      admin: 'Yönetici',
      teacher: 'Öğretmen',
      student: 'Öğrenci',
    };
    return labels[role];
  };

  if (currentUser?.role !== 'admin') {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <p className="text-gray-600">Bu sayfaya erişim yetkiniz bulunmamaktadır.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-indigo-600" />
        <p className="text-gray-600">Kullanıcılar yükleniyor...</p>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-4 p-4 bg-red-50 text-red-700 rounded-lg flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">×</button>
        </div>
      )}
      {successMessage && (
        <div className="mb-4 p-4 bg-green-50 text-green-700 rounded-lg flex items-center justify-between">
          <span>{successMessage}</span>
          <button onClick={() => setSuccessMessage(null)} className="text-green-500 hover:text-green-700">×</button>
        </div>
      )}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-gray-900 mb-2">Kullanıcı Yönetimi</h1>
          <p className="text-gray-600">Kullanıcıları görüntüle, düzenle ve yönet</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Yeni Öğrenci Ekle
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Kullanıcı ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="all">Tüm Roller</option>
            <option value="admin">Yönetici</option>
            <option value="teacher">Öğretmen</option>
            <option value="student">Öğrenci</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-gray-700">Kullanıcı</th>
              <th className="px-6 py-3 text-left text-gray-700">E-posta</th>
              <th className="px-6 py-3 text-left text-gray-700">Rol</th>
              <th className="px-6 py-3 text-left text-gray-700">Durum</th>
              <th className="px-6 py-3 text-left text-gray-700">İşlemler</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredUsers.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center">
                      <span className="text-white">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <span className="text-gray-900">{user.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-gray-700">{user.email}</td>
                <td className="px-6 py-4">
                  <select
                    value={user.role}
                    onChange={(e) => handleRoleChange(user.id, e.target.value as UserRole)}
                    className={`px-3 py-1 rounded-full ${getRoleBadge(user.role)}`}
                  >
                    <option value="admin">Yönetici</option>
                    <option value="teacher">Öğretmen</option>
                    <option value="student">Öğrenci</option>
                  </select>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full ${
                    user.status === 'active' 
                      ? 'bg-green-100 text-green-700' 
                      : 'bg-red-100 text-red-700'
                  }`}>
                    {user.status === 'active' ? 'Aktif' : 'Pasif'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedUser(user)}
                      className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Detay Görüntüle"
                    >
                      <Eye className="w-4 h-4 text-blue-600" />
                    </button>
                    <button
                      onClick={() => {
                        setResetPasswordUser(user);
                        setShowResetPasswordModal(true);
                      }}
                      className="p-2 hover:bg-purple-50 rounded-lg transition-colors"
                      title="Şifre Sıfırla"
                    >
                      <KeyRound className="w-4 h-4 text-purple-600" />
                    </button>
                    <button
                      onClick={() => handleStatusToggle(user.id)}
                      className="p-2 hover:bg-yellow-50 rounded-lg transition-colors"
                      title={user.status === 'active' ? 'Pasifleştir' : 'Aktifleştir'}
                    >
                      {user.status === 'active' ? (
                        <UserX className="w-4 h-4 text-yellow-600" />
                      ) : (
                        <UserCheck className="w-4 h-4 text-green-600" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDeleteUser(user.id)}
                      className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Student Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-gray-900 mb-4">Yeni Öğrenci Ekle</h2>
            {error && (
              <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}
            <form className="space-y-4" onSubmit={handleAddStudent}>
              <div>
                <label className="block text-gray-700 mb-2">Ad Soyad</label>
                <input
                  type="text"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Öğrenci adı"
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-2">E-posta</label>
                <input
                  type="email"
                  value={newStudentEmail}
                  onChange={(e) => setNewStudentEmail(e.target.value)}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="ornek@lms.com"
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Şifre</label>
                <input
                  type="password"
                  value={newStudentPassword}
                  onChange={(e) => setNewStudentPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="••••••••"
                />
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setError(null);
                    setNewStudentName('');
                    setNewStudentEmail('');
                    setNewStudentPassword('');
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  disabled={submitting}
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Ekleniyor...' : 'Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-gray-900 mb-4">Kullanıcı Detayları</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-center mb-4">
                <div className="w-20 h-20 bg-indigo-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-2xl">
                    {selectedUser.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-gray-600">Ad Soyad</p>
                <p className="text-gray-900">{selectedUser.name}</p>
              </div>
              <div>
                <p className="text-gray-600">E-posta</p>
                <p className="text-gray-900">{selectedUser.email}</p>
              </div>
              <div>
                <p className="text-gray-600">Rol</p>
                <span className={`inline-block px-3 py-1 rounded-full ${getRoleBadge(selectedUser.role)}`}>
                  {getRoleLabel(selectedUser.role)}
                </span>
              </div>
              <div>
                <p className="text-gray-600">Durum</p>
                <span className={`inline-block px-3 py-1 rounded-full ${
                  selectedUser.status === 'active' 
                    ? 'bg-green-100 text-green-700' 
                    : 'bg-red-100 text-red-700'
                }`}>
                  {selectedUser.status === 'active' ? 'Aktif' : 'Pasif'}
                </span>
              </div>
            </div>
            <button
              onClick={() => setSelectedUser(null)}
              className="w-full mt-6 px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Kapat
            </button>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {showResetPasswordModal && resetPasswordUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-gray-900 mb-4">Şifre Sıfırla</h2>
            <p className="text-gray-600 mb-4">
              <strong>{resetPasswordUser.name}</strong> ({resetPasswordUser.email}) kullanıcısının şifresini sıfırla
            </p>
            {error && (
              <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}
            <form className="space-y-4" onSubmit={handleResetPassword}>
              <div>
                <label className="block text-gray-700 mb-2">Yeni Şifre</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="En az 6 karakter"
                />
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowResetPasswordModal(false);
                    setResetPasswordUser(null);
                    setNewPassword('');
                    setError(null);
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  disabled={submitting}
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Sıfırlanıyor...' : 'Şifreyi Sıfırla'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

