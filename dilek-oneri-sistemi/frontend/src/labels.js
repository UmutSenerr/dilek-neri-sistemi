export const STATUS = {
  pending: { label: 'Beklemede', mark: '○' },
  in_progress: { label: 'İşlemde', mark: '◐' },
  resolved: { label: 'Çözüldü', mark: '✓' },
  rejected: { label: 'Reddedildi', mark: '✕' },
};
export const TYPE = { talep: 'Talep', sikayet: 'Şikayet', oneri: 'Öneri' };
export const TYPE_HINT = {
  talep: 'Bir hizmet veya işlem istiyorum',
  sikayet: 'Yaşadığım bir sorunu bildirmek istiyorum',
  oneri: 'Bir şeyin daha iyi olması için fikrim var',
};
export const PRIORITY = { dusuk: 'Düşük', normal: 'Normal', yuksek: 'Yüksek' };
export const ROLE = {
  student: 'Öğrenci',
  staff: 'Personel',
  unit_manager: 'Birim sorumlusu',
  admin: 'Sistem yöneticisi',
};

export const fmtDate = (iso) =>
  new Date(iso).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
