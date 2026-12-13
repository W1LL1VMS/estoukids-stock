import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductType,
} from '../types/store';

const intFormatter = new Intl.NumberFormat('fr-FR');

export function formatFCFA(value: number): string {
  return `${intFormatter.format(Math.round(value))}\u00A0FCFA`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatSizeLabel(size: string, productType: ProductType): string {
  if (productType === 'shoes' && /^\d+$/.test(size)) {
    return `EU ${size}`;
  }
  return size;
}

export function paymentMethodMeta(method: PaymentMethod): {
  label: string;
  shortLabel: string;
  badge: string;
  badgeClass: string;
} {
  switch (method) {
    case 'cash_on_delivery':
      return {
        label: 'Paiement à la livraison',
        shortLabel: 'À la livraison',
        badge: 'Livraison',
        badgeClass: 'bg-[#F2ECE3] text-[#231915]',
      };
    case 'wave':
      return {
        label: 'Transfert Wave',
        shortLabel: 'Wave',
        badge: 'Wave',
        badgeClass: 'bg-[#1DC4FF] text-[#05354A]',
      };
    case 'orange_money':
      return {
        label: 'Transfert Orange Money',
        shortLabel: 'Orange Money',
        badge: 'OM',
        badgeClass: 'bg-[#FF6600] text-white',
      };
    case 'mtn_momo':
      return {
        label: 'Transfert MTN MoMo',
        shortLabel: 'MTN MoMo',
        badge: 'MoMo',
        badgeClass: 'bg-[#FFCC00] text-[#1A1A1A]',
      };
    case 'card':
      return {
        label: 'Carte bancaire',
        shortLabel: 'Carte',
        badge: 'CB',
        badgeClass: 'bg-[#1E3A5F] text-white',
      };
  }
}

export function paymentStatusMeta(status: PaymentStatus, method?: PaymentMethod): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'paid':
      return {
        label: 'Payé et vérifié',
        badgeClass: 'bg-[#EEF6F2] text-[#1D5A44] border-[#C5E0D3]',
      };
    case 'refunded':
      return {
        label: 'Remboursé',
        badgeClass: 'bg-[#FDF2F4] text-[#A0253A] border-[#F0C6CE]',
      };
    default:
      if (method && method !== 'cash_on_delivery') {
        return {
          label: 'Transfert à confirmer',
          badgeClass: 'bg-[#FDF7EC] text-[#945814] border-[#EAD0A4]',
        };
      }
      return {
        label: 'À régler à la réception',
        badgeClass: 'bg-[#FDF7EC] text-[#945814] border-[#EAD0A4]',
      };
  }
}

export function orderStatusMeta(status: OrderStatus): {
  label: string;
  description: string;
  stepIndex: number;
  badgeClass: string;
} {
  switch (status) {
    case 'confirmed':
      return {
        label: 'Commande enregistrée',
        description: 'Votre commande a bien été transmise à la boutique EstouKids.',
        stepIndex: 0,
        badgeClass: 'bg-[#EAF4F7] text-[#164C5C] border-[#BBD9E3]',
      };
    case 'preparing':
      return {
        label: 'En préparation',
        description: 'Notre équipe prépare soigneusement votre colis pour l’expédition.',
        stepIndex: 1,
        badgeClass: 'bg-[#FDF7EC] text-[#945814] border-[#EAD0A4]',
      };
    case 'shipped':
      return {
        label: 'En cours de livraison',
        description: 'Votre colis est en route avec notre livreur.',
        stepIndex: 2,
        badgeClass: 'bg-[#EDF3FA] text-[#214B73] border-[#C4D6EA]',
      };
    case 'delivered':
      return {
        label: 'Livrée',
        description: 'Votre commande a été remise. Merci pour votre confiance.',
        stepIndex: 3,
        badgeClass: 'bg-[#EEF6F2] text-[#1D5A44] border-[#C5E0D3]',
      };
    case 'cancelled':
      return {
        label: 'Annulée',
        description: 'Cette commande a été annulée et les articles remis en stock.',
        stepIndex: -1,
        badgeClass: 'bg-[#FDF2F4] text-[#A0253A] border-[#F0C6CE]',
      };
  }
}
