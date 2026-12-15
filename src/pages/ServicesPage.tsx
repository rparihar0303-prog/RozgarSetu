import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  Zap,
  Droplets,
  Brush,
  Hammer,
  Snowflake,
  PaintRoller,
  Wrench,
  Car,
  Package,
  Star,
  Clock3,
  SlidersHorizontal,
  BadgeCheck,
} from 'lucide-react';

import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import acRepairImage from '../images/AC_repair.png';
import applianceRepairImage from '../images/Appliance_Repair.png';
import carpenterImage from '../images/Carpenter.png';
import cleaningImage from '../images/cleaning.png';
import deliveryImage from '../images/Delivery.png';
import driverImage from '../images/Driver.png';
import electricianImage from '../images/Electrician.png';
import painterImage from '../images/Painter.png';
import plumberImage from '../images/Plumber.png';

export type Service = {
  name: string;
  category: string;
  price: number;
  rating: string;
  reviews: string;
  duration: string;
  image: string;
};

export const services: Service[] = [
  {
    name: 'Electrician',
    category: 'Repair & Maintenance',
    price: 199,
    rating: '4.7',
    reviews: '12k',
    duration: '30 min',
    image: electricianImage,
  },
  {
    name: 'Plumber',
    category: 'Home Services',
    price: 199,
    rating: '4.6',
    reviews: '10k',
    duration: '30 min',
    image: plumberImage,
  },
  {
    name: 'Cleaning',
    category: 'Home Services',
    price: 149,
    rating: '4.5',
    reviews: '8k',
    duration: '45 min',
    image: cleaningImage,
  },
  {
    name: 'Carpenter',
    category: 'Repair & Maintenance',
    price: 249,
    rating: '4.6',
    reviews: '7k',
    duration: '1 hr',
    image: carpenterImage,
  },
  {
    name: 'AC Repair',
    category: 'Repair & Maintenance',
    price: 299,
    rating: '4.7',
    reviews: '9k',
    duration: '1 hr',
    image: acRepairImage,
  },
  {
    name: 'Painting',
    category: 'Home Services',
    price: 199,
    rating: '4.5',
    reviews: '6k',
    duration: '1 hr',
    image: painterImage,
  },
  {
    name: 'Appliance Repair',
    category: 'Repair & Maintenance',
    price: 249,
    rating: '4.6',
    reviews: '7k',
    duration: '1 hr',
    image: applianceRepairImage,
  },
  {
    name: 'Driver',
    category: 'Personal Services',
    price: 199,
    rating: '4.7',
    reviews: '5k',
    duration: '30 min',
    image: driverImage,
  },
  {
    name: 'Delivery',
    category: 'Personal Services',
    price: 99,
    rating: '4.5',
    reviews: '4k',
    duration: '30 min',
    image: deliveryImage,
  },
  {
    name: 'Other Services',
    category: 'Other Services',
    price: 99,
    rating: '4.4',
    reviews: '3k',
    duration: '1 hr',
    image: '/services/other-services.jpg',
  },
];

const categories = [
  { name: 'All Services', icon: LayoutGrid },
  { name: 'Electrician', icon: Zap },
  { name: 'Plumber', icon: Droplets },
  { name: 'Cleaning', icon: Brush },
  { name: 'Carpenter', icon: Hammer },
  { name: 'AC Repair', icon: Snowflake },
  { name: 'Painting', icon: PaintRoller },
  { name: 'Appliance Repair', icon: Wrench },
  { name: 'Driver', icon: Car },
  { name: 'Delivery', icon: Package },
];

const filters = [
  'All',
  'Home Services',
  'Repair & Maintenance',
  'Personal Services',
  'Other Services',
];

function getReviewCount(reviews: string) {
  const count = Number.parseFloat(reviews);
  return reviews.toLowerCase().endsWith('k') ? count * 1000 : count;
}

function ServiceCard({ service }: { service: Service }) {
  const [imageError, setImageError] = useState(false);

  return (
    <article className="group min-w-0 overflow-hidden rounded-xl border border-[#E5EAF3] bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg">
      <div className="relative h-[125px] overflow-hidden bg-[#EAF1FB] sm:h-[135px]">
        {!imageError ? (
          <img
            src={service.image}
            alt={service.name}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full place-items-center bg-gradient-to-br from-[#DCE9FB] to-[#F2F6FC] text-[#0B57D0]">
            <LayoutGrid size={38} />
          </div>
        )}

        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#0B57D0] px-2 py-1 text-[10px] font-semibold text-white shadow">
          <BadgeCheck size={12} />
          Verified
        </span>
      </div>

      <div className="p-2.5 sm:p-3">
        <h3 className="truncate text-sm font-bold text-[#14213D]">
          {service.name}
        </h3>

        <div className="mt-1.5 flex items-center gap-1 text-xs text-[#52627C]">
          <Star size={13} fill="#F5B400" className="text-[#F5B400]" />
          <span className="font-semibold text-[#263956]">
            {service.rating}
          </span>
          <span>({service.reviews} reviews)</span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-1">
          <p className="text-sm font-bold text-[#17469B]">
            ₹{service.price} onwards
          </p>

          <span className="flex shrink-0 items-center gap-1 text-[11px] text-[#64748B]">
            <Clock3 size={12} />
            {service.duration}
          </span>
        </div>

        <Link
          to={`/customer/services?q=${encodeURIComponent(service.name)}`}
          className="mt-2.5 flex min-h-8 items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-[#2446A0] to-[#0B57D0] px-2 py-1.5 text-xs font-bold text-white transition hover:brightness-110"
        >
          Book Now <ChevronRight size={14} />
        </Link>
      </div>
    </article>
  );
}

export default function ServicesPage({
  embedded = false,
}: {
  embedded?: boolean;
} = {}) {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [activeCategory, setActiveCategory] = useState('All Services');
  const [sortBy, setSortBy] = useState('Popularity');
  const [showAllCategories, setShowAllCategories] = useState(false);

  const filteredServices = useMemo(() => {
    let result = [...services];

    if (activeFilter !== 'All') {
      result = result.filter(
        (service) => service.category === activeFilter,
      );
    }

    if (activeCategory !== 'All Services') {
      result = result.filter(
        (service) =>
          service.name.toLowerCase() === activeCategory.toLowerCase(),
      );
    }

    if (search.trim()) {
      const term = search.toLowerCase().trim();

      result = result.filter((service) =>
        `${service.name} ${service.category}`.toLowerCase().includes(term),
      );
    }

    if (sortBy === 'Popularity') {
      result.sort(
        (a, b) => getReviewCount(b.reviews) - getReviewCount(a.reviews),
      );
    } else if (sortBy === 'Price: Low to High') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'Price: High to Low') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'Rating') {
      result.sort((a, b) => Number(b.rating) - Number(a.rating));
    }

    return result;
  }, [search, activeFilter, activeCategory, sortBy]);

  const visibleCategories = showAllCategories
    ? categories
    : categories.slice(0, 7);

  const selectCategory = (name: string) => {
    setActiveCategory(name);
    setActiveFilter('All');
  };

  const MainContent = embedded ? 'div' : 'main';

  return (
    <div
      className={
        embedded ? 'w-full' : 'flex min-h-screen flex-col bg-[#F5F7FC]'
      }
    >
      {!embedded && <Header />}

      <MainContent className={embedded ? 'pb-4' : 'flex-1 pb-8'}>
        {/* Page heading */}
        <section className="bg-[#EAF2FF] px-4 pb-2 pt-3 sm:px-6">
          <h1 className="mx-auto max-w-[1366px] text-center text-xl font-extrabold leading-tight text-[#101828] sm:text-2xl lg:text-[34px]">
            All Services{' '}
            <span className="text-[#0B57D0]">
              Find skilled &amp; trusted workers for every need near you.
            </span>
          </h1>
        </section>

        {/* Location and search */}
        <section className="bg-[#EAF2FF] px-3 pb-4 sm:px-6">
          <div className="mx-auto flex max-w-[1366px] flex-col gap-2 rounded-2xl bg-white p-2 shadow-sm sm:flex-row sm:items-center">
            <button
              type="button"
              className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F2F6FD] px-4 text-sm font-semibold text-[#14213D] sm:min-w-[290px]"
            >
              <MapPin size={19} className="text-[#0B2A5B]" />
              Indore, Madhya Pradesh
              <ChevronDown size={17} />
            </button>

            <div className="hidden h-8 w-px bg-[#DCE6F5] sm:block" />

            <div className="flex min-h-11 flex-1 items-center gap-3 rounded-xl bg-[#F8FAFE] px-4">
              <Search size={20} className="shrink-0 text-[#71829D]" />

              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setActiveCategory('All Services');
                }}
                placeholder="Search for services..."
                className="w-full bg-transparent text-sm text-[#14213D] outline-none placeholder:text-[#8290A6]"
              />
            </div>
          </div>
        </section>

        {/* Main content */}
        <section className="mx-auto max-w-[1366px] px-3 pt-2 sm:px-5 lg:px-2">
          <div className="grid items-start gap-5 lg:grid-cols-[238px_minmax(0,1fr)]">
            {/* Sidebar */}
            <aside className="hidden overflow-hidden rounded-xl border border-[#E5EAF3] bg-white lg:block">
              <div className="flex items-center gap-3 bg-[#0B2A5B] px-4 py-3.5 text-sm font-bold text-white">
                <LayoutGrid size={19} />
                Service Categories
              </div>

              <div className="p-2">
                {visibleCategories.map(({ name, icon: Icon }) => {
                  const active = activeCategory === name;

                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => selectCategory(name)}
                      className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-[13px] font-medium transition ${active
                        ? 'bg-[#EAF1FF] text-[#0B57D0]'
                        : 'text-[#263956] hover:bg-[#F2F6FD]'
                        }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon size={19} className="shrink-0 text-[#0B57D0]" />
                        <span className="truncate">{name}</span>
                      </span>
                      {name === activeCategory && (
                        <ChevronRight size={16} />
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setShowAllCategories(!showAllCategories)}
                  className="mt-2 flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#F2F6FD] text-xs font-semibold text-[#263956] hover:bg-[#E7EFFB]"
                >
                  {showAllCategories ? 'Show Less' : 'View More'}
                  <ChevronDown
                    size={14}
                    className={showAllCategories ? 'rotate-180' : ''}
                  />
                </button>
              </div>
            </aside>

            {/* Service listing */}
            <div className="min-w-0">
              {/* Category filters and sort */}
              <div className="mb-3 flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {filters.map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => {
                        setActiveFilter(filter);
                        setActiveCategory('All Services');
                      }}
                      className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${activeFilter === filter
                        ? 'border-[#0B57D0] bg-[#0B57D0] text-white'
                        : 'border-[#E1E8F3] bg-white text-[#263956] hover:border-[#0B57D0]'
                        }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2">
                  <SlidersHorizontal
                    size={16}
                    className="text-[#52627C]"
                  />

                  <span className="text-xs font-medium text-[#52627C]">
                    Sort By:
                  </span>

                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                    className="max-w-[160px] rounded-full border border-[#E1E8F3] bg-white px-3 py-2 text-xs font-semibold text-[#263956] outline-none focus:border-[#0B57D0]"
                  >
                    <option>Popularity</option>
                    <option>Rating</option>
                    <option>Price: Low to High</option>
                    <option>Price: High to Low</option>
                  </select>
                </div>
              </div>

              {/* Mobile category selection */}
              <div className="mb-3 lg:hidden">
                <select
                  value={activeCategory}
                  onChange={(event) => selectCategory(event.target.value)}
                  className="w-full rounded-xl border border-[#E1E8F3] bg-white px-4 py-3 text-sm font-medium text-[#263956] outline-none"
                >
                  {categories.map((category) => (
                    <option key={category.name} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cards */}
              {filteredServices.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                  {filteredServices.map((service) => (
                    <ServiceCard key={service.name} service={service} />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-[#E5EAF3] bg-white px-4 py-14 text-center">
                  <Search
                    size={30}
                    className="mx-auto text-[#8CA0BD]"
                  />
                  <h2 className="mt-3 font-bold text-[#14213D]">
                    No services found
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Try another service name or category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setActiveFilter('All');
                      setActiveCategory('All Services');
                    }}
                    className="mt-4 rounded-lg bg-[#0B57D0] px-4 py-2 text-sm font-semibold text-white"
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </MainContent>

      {!embedded && <Footer />}
    </div>
  );
}