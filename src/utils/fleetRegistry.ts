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

const DEFAULT_PARTNER_FLEETS: OwnerFleetOption[] = [
  {
    companyName: 'Jharkhand Express Fleet',
    ownerName: 'Rameshwar Prasad',
    buses: [
      {
        number: 'JH01PA7421',
        route: 'Ranchi → Dhanbad',
        capacity: 45,
        busType: 'AC Sleeper Coach',
        isActive: true,
      },
      {
        number: 'JH01XY3021',
        route: 'Ranchi → Bokaro',
        capacity: 42,
        busType: 'AC Semi-Sleeper',
        isActive: true,
      },
      {
        number: 'JH01DX1024',
        route: 'Ranchi → Tata (Jamshedpur)',
        capacity: 44,
        busType: 'Intercity Express',
        isActive: true,
      },
    ],
  },
  {
    companyName: 'Star Travels',
    ownerName: 'Vikramjit Sinha',
    buses: [
      {
        number: 'JH05BS1187',
        route: 'Ranchi → Patna',
        capacity: 50,
        busType: 'Volvo B9R Express',
        isActive: true,
      },
      {
        number: 'JH05RT7765',
        route: 'Ranchi → Giridih',
        capacity: 38,
        busType: 'Intercity Express',
        isActive: true,
      },
    ],
  },
  {
    companyName: 'Chotanagpur Coach Lines',
    ownerName: 'Sandeep Oraon',
    buses: [
      {
        number: 'JH01CT6699',
        route: 'Ranchi → Hazaribagh',
        capacity: 40,
        busType: 'Non-AC Deluxe',
        isActive: true,
      },
      {
        number: 'JH01RK2204',
        route: 'Ranchi → Ramgarh',
        capacity: 36,
        busType: 'Express Deluxe',
        isActive: true,
      },
    ],
  },
  {
    companyName: 'Fast Travels',
    ownerName: 'Arvind Tiwari',
    buses: [
      {
        number: 'BR05RT7765',
        route: 'Ranchi → Giridih',
        capacity: 40,
        busType: 'Intercity Coach',
        isActive: true,
      },
      {
        number: 'JH02FT4410',
        route: 'Hazaribagh → Dhanbad',
        capacity: 42,
        busType: 'AC Deluxe',
        isActive: true,
      },
    ],
  },
];

function normalizePlate(plate: string): string {
  return plate.replace(/-/g, '').toUpperCase().trim();
}

export function getCompanyOwnerRosters(): OwnerFleetOption[] {
  const byCompany = new Map<string, OwnerFleetOption>();

  const upsertCompany = (
    companyName: string,
    ownerName: string,
    buses: OwnerBusItem[]
  ) => {
    const trimmedCompany = companyName.trim();
    if (!trimmedCompany) return;
    const key = trimmedCompany.toLowerCase();
    const existing = byCompany.get(key);
    if (!existing) {
      byCompany.set(key, {
        companyName: trimmedCompany,
        ownerName: ownerName.trim() || trimmedCompany,
        buses: [...buses],
      });
      return;
    }
    if (ownerName.trim() && existing.ownerName === existing.companyName) {
      existing.ownerName = ownerName.trim();
    }
    const existingPlates = new Set(existing.buses.map((b) => normalizePlate(b.number)));
    buses.forEach((b) => {
      const p = normalizePlate(b.number);
      if (p && !existingPlates.has(p)) {
        existing.buses.push(b);
        existingPlates.add(p);
      }
    });
  };

  DEFAULT_PARTNER_FLEETS.forEach((f) =>
    upsertCompany(f.companyName, f.ownerName, f.buses)
  );

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;

      if (key.startsWith('wmb-operator-data:')) {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        if (parsed && parsed.companyName && Array.isArray(parsed.buses)) {
          const opBuses: OwnerBusItem[] = parsed.buses.map(
            (b: {
              number: string;
              route?: string;
              capacity?: number;
              busType?: string;
              isActive?: boolean;
            }) => ({
              number: b.number,
              route: b.route || 'Intercity Route',
              capacity: b.capacity || 42,
              busType: b.busType || 'Intercity Coach',
              isActive: b.isActive !== false,
            })
          );
          upsertCompany(parsed.companyName, parsed.companyName, opBuses);
        }
      } else if (key.startsWith('wmb-admin-data:')) {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        if (parsed && Array.isArray(parsed.busOwners)) {
          const adminBuses = Array.isArray(parsed.buses) ? parsed.buses : [];
          parsed.busOwners.forEach(
            (owner: { companyName?: string; ownerName?: string }) => {
              if (!owner.companyName) return;
              const matchedBuses: OwnerBusItem[] = adminBuses
                .filter(
                  (b: { ownerCompany?: string }) =>
                    b.ownerCompany?.toLowerCase() === owner.companyName?.toLowerCase()
                )
                .map(
                  (b: {
                    number: string;
                    route?: string;
                    capacity?: number;
                    busType?: string;
                    status?: string;
                  }) => ({
                    number: b.number,
                    route: b.route || 'Intercity Route',
                    capacity: b.capacity || 44,
                    busType: b.busType || 'Coach',
                    isActive: b.status !== 'Maintenance',
                  })
                );
              upsertCompany(
                owner.companyName,
                owner.ownerName || owner.companyName,
                matchedBuses
              );
            }
          );
        }
      }
    }
  } catch {
    // ignore storage parsing issues
  }

  return Array.from(byCompany.values());
}
