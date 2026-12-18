import 'dotenv/config';
import { connectToMongoDB, disconnectFromMongoDB } from '../config/db.ts';
import { CollectionArea } from '../modules/area/area.model.ts';
import { WasteCategory } from '../modules/category/category.model.ts';
import { RecyclingCenter } from '../modules/recycling/recycling-center.model.ts';

const CATEGORIES = [
  {
    name: 'Plastic Waste',
    slug: 'plastic-waste',
    description:
      'Clean household and commercial plastics sorted for mechanical recycling into pellets and reusable goods.',
    examples: ['PET bottles', 'HDPE jugs', 'Food containers', 'Packaging film'],
    imageUrl:
      'https://images.unsplash.com/photo-1595278069441-2cf29f8005a4?auto=format&fit=crop&w=800&q=80',
    pricePerKg: 25,
    isActive: true,
  },
  {
    name: 'Paper & Cardboard',
    slug: 'paper-cardboard',
    description:
      'Dry paper products and corrugated cartons pulped and reprocessed into recycled paper stock.',
    examples: ['Cardboard boxes', 'Newspapers', 'Office paper', 'Magazines'],
    imageUrl:
      'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=800&q=80',
    pricePerKg: 18,
    isActive: true,
  },
  {
    name: 'Glass Bottles',
    slug: 'glass-bottles',
    description:
      'Sorted clear, green, and amber glass containers crushed into cullet for endless closed-loop recycling.',
    examples: ['Beverage bottles', 'Food jars', 'Cosmetic bottles'],
    imageUrl:
      'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=800&q=80',
    pricePerKg: 22,
    isActive: true,
  },
  {
    name: 'Metal & Cans',
    slug: 'metal-cans',
    description:
      'Ferrous and non-ferrous scrap metals including aluminum cans and steel tins with high recovery value.',
    examples: ['Aluminum cans', 'Tin food cans', 'Scrap copper', 'Steel fixtures'],
    imageUrl:
      'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=800&q=80',
    pricePerKg: 40,
    isActive: true,
  },
  {
    name: 'Organic Waste',
    slug: 'organic-waste',
    description:
      'Biodegradable kitchen scraps and garden trimmings diverted from landfills into nutrient-rich compost.',
    examples: ['Vegetable peels', 'Coffee grounds', 'Leaves', 'Yard trimmings'],
    imageUrl:
      'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=800&q=80',
    pricePerKg: 12,
    isActive: true,
  },
  {
    name: 'E-Waste',
    slug: 'e-waste',
    description:
      'Responsible collection and certified dismantling of discarded electronics to prevent toxic leakage.',
    examples: ['Old chargers', 'Keyboards', 'Small appliances', 'Cables', 'Circuit boards'],
    imageUrl:
      'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=800&q=80',
    pricePerKg: 55,
    isActive: true,
  },
];

const AREAS = [
  { name: 'Dhanmondi', city: 'Dhaka', description: 'Residential and commercial coverage across Roads 1–32.' },
  { name: 'Gulshan', city: 'Dhaka', description: 'Gulshan 1 and 2 apartments, offices, and embassies.' },
  { name: 'Banani', city: 'Dhaka', description: 'Full daily slot coverage for Banani blocks A–L.' },
  { name: 'Uttara', city: 'Dhaka', description: 'Sectors 1–14 household and business pickups.' },
  { name: 'Mirpur', city: 'Dhaka', description: 'Mirpur DOHS, Pallabi, and Sections 1–12.' },
  { name: 'Agrabad', city: 'Chattogram', description: 'Commercial hub and surrounding residential zones.' },
];

const CENTERS = [
  {
    name: 'TerraLoop Central MRF',
    address: 'Plot 14, Tejgaon Industrial Area',
    city: 'Dhaka',
    acceptedCategories: ['Plastic Waste', 'Paper & Cardboard', 'Metal & Cans'],
  },
  {
    name: 'GreenCycle E-Recovery Hub',
    address: 'Sector 11 Industrial Road, Uttara',
    city: 'Dhaka',
    acceptedCategories: ['E-Waste', 'Metal & Cans', 'Glass Bottles'],
  },
  {
    name: 'EcoSoil Compost Facility',
    address: 'Kachpur Green Zone, Narayanganj',
    city: 'Dhaka',
    acceptedCategories: ['Organic Waste'],
  },
];

async function main() {
  await connectToMongoDB();

  for (const cat of CATEGORIES) {
    await WasteCategory.updateOne({ slug: cat.slug }, { $setOnInsert: cat }, { upsert: true });
  }
  for (const area of AREAS) {
    await CollectionArea.updateOne(
      { name: area.name, city: area.city },
      { $setOnInsert: { ...area, isActive: true } },
      { upsert: true }
    );
  }
  for (const center of CENTERS) {
    await RecyclingCenter.updateOne(
      { name: center.name },
      { $setOnInsert: { ...center, isActive: true } },
      { upsert: true }
    );
  }

  console.log('Seeded waste categories, collection areas, and recycling centers.');
  await disconnectFromMongoDB();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
