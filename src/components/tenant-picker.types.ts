import type { Listing } from '@/lib/listings';

export type TenantOption = {
  key: Listing['tenantType'];
  /** Full label, used where there is room. */
  label: string;
  /** Short label — segmented controls give each option a third of the width. */
  short: string;
};

export type TenantPickerProps = {
  value: Listing['tenantType'];
  onChange: (value: Listing['tenantType']) => void;
  options: TenantOption[];
  /**
   * Passed in rather than read from a hook: these components render inside a
   * native host, so they take the resolved scheme from the parent screen.
   */
  scheme: 'light' | 'dark';
};
