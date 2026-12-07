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
import { RideSettings } from '@/components/ride/RideSettings';
import { OfflineMapCard } from '@/components/map/OfflineMapCard';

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
      const res = await userApi.updateProfile({ name, emergencyContacts });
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
        <h1 className="text-[28px] font-normal leading-tight mb-1">{t('profile.title')}</h1>
      </div>

      {/* Header Card */}
      <div className="card p-6 flex items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center shrink-0">
          <span className="font-display font-semibold text-4xl text-foreground">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </span>
        </div>
        <div>
          <h2 className="font-display font-semibold text-2xl">{user?.name}</h2>
          <p className="font-semibold text-muted-foreground mb-2">{user?.phone ? `+91 ${user.phone.replace(/\D/g, '').slice(-10)}` : user?.email}</p>
          <span className="pill bg-ink text-white px-3 py-1 font-semibold text-xs uppercase tracking-widest">
            {user?.role}
          </span>
        </div>
      </div>

      {/* Personal Info */}
      <div className="card p-6 space-y-4">
        <h3 className="section-label">{t('profile.details')}</h3>
        
        <div className="space-y-1">
          <label className="section-label">{t('profile.name')}</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field"
            placeholder={t('auth.name')}
          />
        </div>

        <div className="space-y-1">
          <label className="section-label">{t('profile.phone')}</label>
          <input
            value={phone ? `+91 ${phone.replace(/\D/g, '').slice(-10)}` : ''}
            readOnly
            className="field opacity-60"
            aria-label={t('auth.phone')}
          />
        </div>
      </div>

      {/* Language */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Globe className="w-5 h-5 text-muted-foreground" />
          <h3 className="section-label mb-0">{t('profile.language')}</h3>
        </div>
        <LanguageSwitcher />
      </div>

      <RideSettings />

      <OfflineMapCard />

      {/* Emergency Contacts (SOS) */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-danger" />
            <h3 className="section-label mb-0 text-foreground">{t('profile.emergencyContacts')}</h3>
          </div>
          <button onClick={addContact} className="w-10 h-10 rounded-full bg-primary flex items-center justify-center" aria-label="Add contact">
            <Plus className="w-5 h-5 text-foreground" />
          </button>
        </div>

        {emergencyContacts.length === 0 && (
          <div className="bg-surface-2 p-4 rounded-2xl text-sm text-muted-foreground text-center">
            {t('profile.noContacts')}
          </div>
        )}

        {emergencyContacts.map((contact, i) => (
          <div key={i} className="bg-surface-2 p-4 rounded-2xl space-y-3 relative">
            <div className="flex items-center justify-between">
              <span className="pill bg-ink text-white">{t('nav.sos')} {i + 1}</span>
              <button onClick={() => removeContact(i)} className="text-danger hover:text-red-700 transition-colors">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
            <input
              value={contact.name}
              onChange={(e) => updateContact(i, 'name', e.target.value)}
              placeholder={t('profile.contactName')}
              className="field bg-surface text-sm py-2"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={contact.phone}
                onChange={(e) => updateContact(i, 'phone', e.target.value)}
                placeholder={t('profile.contactPhone')}
                className="field bg-surface text-sm py-2 font-mono"
                type="tel"
              />
              <input
                value={contact.relationship}
                onChange={(e) => updateContact(i, 'relationship', e.target.value)}
                placeholder="Relationship"
                className="field bg-surface text-sm py-2"
              />
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => saveProfile()}
        disabled={isPending}
        className="btn-dark w-full h-14 mb-8"
      >
        <Save className="w-5 h-5" />
        {isPending ? t('common.loading') : t('profile.save')}
      </button>

      {/* Danger Zone */}
      <div className="card p-6 space-y-3 mt-8">
        <h3 className="section-label">
          {t('nav.profile')}
        </h3>

        <button onClick={handleLogout} className="btn-ghost w-full">
          <LogOut className="w-5 h-5" />
          {t('nav.logout')}
        </button>

        {!showDeleteConfirm ? (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full min-h-12 rounded-full text-danger font-semibold flex items-center justify-center gap-2"
          >
            <Trash2 className="w-5 h-5" />
            {t('common.delete')} ACCOUNT
          </button>
        ) : (
          <div className="bg-surface-2 p-4 rounded-2xl">
            <p className="font-semibold text-danger mb-4 text-center">{t('common.confirm')}?</p>
            <div className="flex gap-3">
              <button onClick={() => setShowDeleteConfirm(false)} className="btn-ghost flex-1">
                {t('common.cancel')}
              </button>
              <button onClick={handleDeleteAccount} className="btn-danger flex-1">
                {t('common.yes')}, {t('common.delete')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
