export type BabyGender = 'male' | 'female' | 'other';

export type BabyProfile = {
  id: string;
  familyId: string;
  name: string;
  dateOfBirth: string;
  gender: BabyGender;
  birthWeight: number;
  currentWeight?: number;
  photoUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
};

export type CreateBabyInput = {
  name: string;
  dateOfBirth: string;
  gender: BabyGender;
  birthWeight: number;
  currentWeight?: number;
  photoUrl?: string;
  notes?: string;
};