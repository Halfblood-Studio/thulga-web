// Sunucu eylemlerinin forma döndürdüğü durum.
export type FormState = {
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  // Hata durumunda form sıfırlanmasın diye girilen değerler geri döner (şifre hariç).
  values?: Record<string, string>;
} | null;
