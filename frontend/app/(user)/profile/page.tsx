'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Phone, Globe, Save, Plus, Trash2, LogOut, AlertTriangle } from 'lucide-react';
import { userApi, authApi } from '@/lib/api';
import { useAuthStore } from '@/store';
import { useToast } from '@/components/shared/Toast';
import { LoadingGrid } from '@/components/shared/States';
import { useRouter } from 'next/navigation';
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

export default function ProfilePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user, setUser, logout: storeLogout } = useAuthStore();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [emergencyContacts, setEmergencyContacts] = useState<Array<{ name: string; phone: string; relationship: string }>>(
    (user?.emergencyContacts || []).map(c => ({ ...c, relationship: (c as any).relationship || '' }))
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const { isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const data = await userApi.getProfile();
      if (data.success) {
        setName(data.data.user.name);
        setPhone(data.data.user.phone || '');
        setEmergencyContacts((data.data.user.emergencyContacts || []).map((c: any) => ({ ...c, relationship: c.relationship || '' })));
        setUser(data.data.user);
      }
      return data;
    },
  });

  const { mutate: saveProfile, isPending } = useMutation({
    mutationFn: async () => {
      const res = await userApi.updateProfile({ name, phone, emergencyContacts });
      return res?.data?.user ?? null;
    },

    onSuccess: (updatedUser) => {
      if (updatedUser) {
        setUser({
          _id: updatedUser._id,
          name: updatedUser.name,
          email: updatedUser.email || '',
          phone: updatedUser.phone,
          role: updatedUser.role || 'user',
          language: updatedUser.language || 'en',
          emergencyContacts: updatedUser.emergencyContacts || emergencyContacts,
          savedLocations: updatedUser.savedLocations || [],
        });
      }
      toast.success(t('profile.saved'), '');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (error: any) => {
      toast.error(t('common.error'), error.message);
    },
  });

  const handleLogout = async () => {
    try { await authApi.logout(); } catch {}
    storeLogout();
    router.push('/');
  };

  const handleDeleteAccount = async () => {
    try {
      await userApi.deleteAccount();
      storeLogout();
      router.push('/');
      toast.success(t('common.confirm'), '');
    } catch (error: any) {
      toast.error(t('common.error'), error.message);
    }
  };

  const addContact = () => {
    if (emergencyContacts.length >= 3) {
      toast.error(t('profile.maxContacts'), '');
      return;
    }
    setEmergencyContacts([...emergencyContacts, { name: '', phone: '', relationship: '' }]);
  };

  const updateContact = (i: number, field: 'name' | 'phone' | 'relationship', value: string) => {
    const updated = [...emergencyContacts];
    updated[i] = { ...updated[i], [field]: value };
    setEmergencyContacts(updated);
  };

  const removeContact = (i: number) => {
    setEmergencyContacts(emergencyContacts.filter((_, j) => j !== i));
  };

  if (isLoading) return <LoadingGrid />;

  return (
    <div className="space-y-6 max-w-xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="font-display text-3xl font-black uppercase mb-1">{t('profile.title')}</h1>
        <p className="text-black font-bold bg-white inline-block px-2 border-2 border-black shadow-neo-sm">
          {t('home.subtitle')}
        </p>
      </div>

      {/* Header Card */}
      <div className="neo-card p-6 bg-white border-[3px] border-black flex items-center gap-6 shadow-[6px_6px_0px_0px_#000]">
        <div className="w-20 h-20 bg-primary border-4 border-black flex items-center justify-center shadow-neo-sm">
          <span className="font-display font-black text-4xl text-black">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </span>
        </div>
        <div>
          <h2 className="font-display font-black text-2xl uppercase tracking-tight">{user?.name}</h2>
          <p className="font-bold text-muted-foreground mb-2">{user?.email}</p>
          <span className="badge-neo bg-black text-white px-3 py-1 font-bold text-xs uppercase tracking-widest">
            {user?.role}
          </span>
        </div>
      </div>

      {/* Personal Info */}
      <div className="neo-card p-6 bg-white border-[3px] border-black space-y-4">
        <h3 className="section-label text-xl">{t('admin.analytics')}</h3>
        
        <div className="space-y-1">
          <label className="section-label">{t('profile.name')}</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-neo"
            placeholder={t('auth.name')}
          />
        </div>

        <div className="space-y-1">
          <label className="section-label">{t('profile.phone')}</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="input-neo"
            placeholder={t('auth.phone')}
            type="tel"
          />
        </div>
      </div>

      {/* Language */}
      <div className="neo-card p-6 bg-white border-[3px] border-black space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Globe className="w-6 h-6 text-primary" />
          <h3 className="section-label text-xl mb-0">{t('profile.language')}</h3>
        </div>
        <LanguageSwitcher />
      </div>

      {/* Emergency Contacts (SOS) */}
      <div className="neo-card p-6 bg-warning border-[3px] border-black space-y-4 shadow-[6px_6px_0px_0px_#000]">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-black" />
            <h3 className="section-label text-xl mb-0 text-black">{t('profile.emergencyContacts')}</h3>
          </div>
          <button onClick={addContact} className="btn-primary p-2 border-[3px] border-black shadow-[2px_2px_0px_0px_#000]">
            <Plus className="w-5 h-5 text-black" />
          </button>
        </div>

        {emergencyContacts.length === 0 && (
          <div className="bg-white p-4 border-[3px] border-black font-bold text-center">
            {t('profile.noContacts')}
          </div>
        )}

        {emergencyContacts.map((contact, i) => (
          <div key={i} className="bg-white p-4 border-[3px] border-black space-y-3 relative shadow-[2px_2px_0px_0px_#000]">
            <div className="flex items-center justify-between">
              <span className="font-black uppercase tracking-wider text-sm bg-black text-white px-2 py-0.5">{t('nav.sos')} {i + 1}</span>
              <button onClick={() => removeContact(i)} className="text-danger hover:text-red-700 transition-colors">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
            <input
              value={contact.name}
              onChange={(e) => updateContact(i, 'name', e.target.value)}
              placeholder={t('profile.contactName')}
              className="input-neo text-sm py-2"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={contact.phone}
                onChange={(e) => updateContact(i, 'phone', e.target.value)}
                placeholder={t('profile.contactPhone')}
                className="input-neo text-sm py-2 font-mono"
                type="tel"
              />
              <input
                value={contact.relationship}
                onChange={(e) => updateContact(i, 'relationship', e.target.value)}
                placeholder="Relationship"
                className="input-neo text-sm py-2"
              />
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => saveProfile()}
        disabled={isPending}
        className="btn-primary w-full h-16 text-xl shadow-[4px_4px_0px_0px_#000] mb-8 uppercase font-bold"
      >
        <Save className="w-6 h-6 mr-2" />
        {isPending ? t('common.loading') : t('profile.save')}
      </button>

      {/* Danger Zone */}
      <div className="neo-card p-6 bg-surface-2 border-[3px] border-black space-y-4 mt-8">
        <h3 className="section-label text-xl text-danger flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" /> {t('sos.title')}
        </h3>

        <button onClick={handleLogout} className="w-full py-4 bg-white border-[3px] border-black font-bold uppercase tracking-wider hover:bg-surface transition-colors flex items-center justify-center shadow-[4px_4px_0px_0px_#000]">
          <LogOut className="w-5 h-5 mr-2" />
          {t('nav.logout')}
        </button>

        {!showDeleteConfirm ? (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full py-4 bg-danger text-white border-[3px] border-black font-bold uppercase tracking-wider hover:bg-red-600 transition-colors flex items-center justify-center shadow-[4px_4px_0px_0px_#000]"
          >
            <Trash2 className="w-5 h-5 mr-2" />
            {t('common.delete')} ACCOUNT
          </button>
        ) : (
          <div className="bg-white p-4 border-[3px] border-black">
            <p className="font-bold text-danger uppercase mb-4 text-center">{t('common.confirm')}?</p>
            <div className="flex gap-3">
              <button onClick={() => setShowDeleteConfirm(false)} className="btn-ghost flex-1 border-[3px] border-black uppercase font-bold">
                {t('common.cancel')}
              </button>
              <button onClick={handleDeleteAccount} className="btn-danger flex-1 shadow-[2px_2px_0px_0px_#000] uppercase font-bold">
                {t('common.yes')}, {t('common.delete')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
