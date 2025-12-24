import React, { useState } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { User, Mail, Shield, Save } from 'lucide-react';

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
  });
  const [isSaved, setIsSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(formData);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const getRoleBadge = (role: string) => {
    const badges = {
      admin: 'bg-purple-100 text-purple-700',
      teacher: 'bg-blue-100 text-blue-700',
      student: 'bg-green-100 text-green-700',
    };
    return badges[role as keyof typeof badges] || 'bg-gray-100 text-gray-700';
  };

  const getRoleLabel = (role: string) => {
    const labels = {
      admin: 'Yönetici',
      teacher: 'Öğretmen',
      student: 'Öğrenci',
    };
    return labels[role as keyof typeof labels] || role;
  };

  const getEditableFields = () => {
    if (user?.role === 'admin') {
      return {
        canEditName: true,
        canEditEmail: true,
        canEditRole: false,
      };
    }
    if (user?.role === 'teacher') {
      return {
        canEditName: true,
        canEditEmail: true,
        canEditRole: false,
      };
    }
    return {
      canEditName: true,
      canEditEmail: false,
      canEditRole: false,
    };
  };

  const editableFields = getEditableFields();

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-gray-900 mb-2">Profil Ayarları</h1>
        <p className="text-gray-600">Profil bilgilerinizi görüntüleyin ve güncelleyin</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-8">
        <div className="flex items-center gap-6 mb-8 pb-8 border-b border-gray-200">
          <div className="w-20 h-20 bg-indigo-600 rounded-full flex items-center justify-center">
            <User className="w-10 h-10 text-white" />
          </div>
          <div>
            <h2 className="text-gray-900 mb-2">{user?.name}</h2>
            <span className={`inline-block px-3 py-1 rounded-full ${getRoleBadge(user?.role || '')}`}>
              {getRoleLabel(user?.role || '')}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4" />
                <span>Ad Soyad</span>
              </div>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              disabled={!editableFields.canEditName}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            {!editableFields.canEditName && (
              <p className="text-gray-500 mt-1">Bu alanı düzenleyemezsiniz</p>
            )}
          </div>

          <div>
            <label className="block text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                <span>E-posta</span>
              </div>
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              disabled={!editableFields.canEditEmail}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            {!editableFields.canEditEmail && (
              <p className="text-gray-500 mt-1">
                E-posta adresinizi değiştirmek için yöneticinizle iletişime geçin
              </p>
            )}
          </div>

          <div>
            <label className="block text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <span>Rol</span>
              </div>
            </label>
            <input
              type="text"
              value={getRoleLabel(user?.role || '')}
              disabled
              className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-100 cursor-not-allowed"
            />
            <p className="text-gray-500 mt-1">
              Rolünüz yalnızca yönetici tarafından değiştirilebilir
            </p>
          </div>

          {user?.role === 'admin' && (
            <div className="p-4 bg-purple-50 rounded-lg">
              <p className="text-purple-700">
                ℹ️ Yönetici olarak tüm profil bilgilerinizi düzenleyebilirsiniz
              </p>
            </div>
          )}

          {user?.role === 'teacher' && (
            <div className="p-4 bg-blue-50 rounded-lg">
              <p className="text-blue-700">
                ℹ️ Öğretmen olarak adınızı ve e-posta adresinizi güncelleyebilirsiniz
              </p>
            </div>
          )}

          {user?.role === 'student' && (
            <div className="p-4 bg-green-50 rounded-lg">
              <p className="text-green-700">
                ℹ️ Öğrenci olarak yalnızca adınızı güncelleyebilirsiniz
              </p>
            </div>
          )}

          {isSaved && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-700">✓ Profil bilgileriniz başarıyla güncellendi!</p>
            </div>
          )}

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Save className="w-5 h-5" />
            Değişiklikleri Kaydet
          </button>
        </form>

        <div className="mt-8 pt-8 border-t border-gray-200">
          <h3 className="text-gray-900 mb-4">Hesap Bilgileri</h3>
          <div className="space-y-3 text-gray-600">
            <div className="flex justify-between">
              <span>Hesap Durumu</span>
              <span className="text-green-600">Aktif</span>
            </div>
            <div className="flex justify-between">
              <span>Üyelik Tarihi</span>
              <span>1 Eylül 2024</span>
            </div>
            <div className="flex justify-between">
              <span>Son Giriş</span>
              <span>Bugün, 14:32</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

