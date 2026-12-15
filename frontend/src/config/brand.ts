export interface BrandConfig {
  shortName: string;
  fullName: string;
  workingName: string;
  regionLabel: string;
  tagline: string;
  currency: {
    code: 'INR';
    symbol: '₹';
  };
  supportEmail: string;
}

export const BRAND_CONFIG: BrandConfig = {
  shortName: 'R2K',
  fullName: 'Rome 2 Kolkata',
  workingName: 'R2K · Rome 2 Kolkata',
  regionLabel: 'Kolkata & Greater Kolkata',
  tagline: 'Personalised journeys, fair local prices, and companion travel',
  currency: {
    code: 'INR',
    symbol: '₹',
  },
  supportEmail: 'support@example.invalid',
};
