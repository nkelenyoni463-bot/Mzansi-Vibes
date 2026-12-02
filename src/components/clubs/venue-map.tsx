import Link from "next/link";

type Props = {
  clubId: string;
  name: string;
  address: string;
  city: string;
  province: string;
};

export function venueQuery({ address, city, province }: Pick<Props, "address" | "city" | "province">) {
  return [address, city, province, "South Africa"].filter(Boolean).join(", ");
}

export function VenueMap({ clubId, name, address, city, province }: Props) {
  const q = venueQuery({ address, city, province });
  const embed = `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`;

  return (
    <div className="club-profile-map overflow-hidden rounded-xl border border-[var(--gold-border)]">
      <iframe title={`Map of ${name}`} src={embed} className="h-40 w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      <Link href={`/clubs/${clubId}/directions`} className="block p-2.5 text-center text-sm text-[var(--gold)]">
        Get directions
      </Link>
    </div>
  );
}
