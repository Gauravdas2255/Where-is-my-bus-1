export interface OwnerBusItem {
  number: string;
  route: string;
  capacity: number;
  busType?: string;
  isActive: boolean;
}

export interface OwnerFleetOption {
  companyName: string;
  ownerName: string;
  buses: OwnerBusItem[];
}

const DEFAULT_PARTNER_FLEETS: OwnerFleetOption[] = [];
