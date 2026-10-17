/*
# Rozgar Setu — Starter skill catalogue

1. Seed data
- Adds common Indian workforce categories such as electrical, plumbing, construction, hospitality, cleaning, driving, agriculture, office support, logistics, and technicians.
- Adds practical searchable skills under each category.

2. Data safety
- Uses `ON CONFLICT DO NOTHING`, so existing administrator-managed catalogue data is preserved.
- Does not replace, delete, or deactivate any existing category or skill.

3. Security
- Uses the existing public read and administrator management policies from the core schema.
*/

INSERT INTO public.skill_categories (name, description, icon, sort_order) VALUES
('Electrical', 'Electrical installation, repair and maintenance work.', 'zap', 1),
('Plumbing', 'Water, drainage and plumbing services.', 'droplets', 2),
('Carpentry', 'Furniture, woodwork and site carpentry.', 'hammer', 3),
('Cleaning & Housekeeping', 'Home, office, hotel and facility cleaning.', 'sparkles', 4),
('Construction', 'Site labour, masonry and finishing work.', 'building', 5),
('Hospitality', 'Hotel, restaurant and kitchen roles.', 'utensils', 6),
('Driving & Logistics', 'Driving, delivery, warehouse and logistics work.', 'truck', 7),
('Agriculture', 'Farm, harvesting and equipment support.', 'sprout', 8),
('Office Support', 'Office assistance, reception and facility support.', 'briefcase', 9),
('Technicians', 'Repair, installation and technical support.', 'settings', 10)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.skills (name, category_id, description)
SELECT value.name, categories.id, value.description
FROM (VALUES
  ('Domestic electrician', 'Electrical repair and installation for homes.'),
  ('Industrial electrician', 'Electrical maintenance for commercial and industrial sites.'),
  ('Solar installation', 'Solar panel installation and maintenance.'),
  ('Pipe fitting', 'Water supply and pipe fitting.'),
  ('Bathroom plumbing', 'Bathroom fixture and drainage work.'),
  ('Furniture carpentry', 'Furniture making and repair.'),
  ('Site carpentry', 'Construction site woodwork and shuttering.'),
  ('House cleaning', 'Residential cleaning and housekeeping.'),
  ('Hotel housekeeping', 'Room and facility housekeeping.'),
  ('Masonry', 'Brick, block and concrete construction work.'),
  ('Painter', 'Interior and exterior painting.'),
  ('Kitchen helper', 'Food preparation and kitchen support.'),
  ('Cook', 'Home, hotel and restaurant cooking.'),
  ('Waiter', 'Restaurant and hospitality service.'),
  ('Delivery driver', 'Local delivery and route support.'),
  ('Warehouse assistant', 'Packing, loading and inventory support.'),
  ('Farm labourer', 'Planting, harvesting and field support.'),
  ('Office assistant', 'Office administration and support.'),
  ('AC technician', 'Air-conditioning installation and repair.'),
  ('Appliance repair', 'Home appliance diagnosis and repair.')
) AS value(name, description)
JOIN public.skill_categories categories ON categories.name = CASE
  WHEN value.name IN ('Domestic electrician', 'Industrial electrician', 'Solar installation') THEN 'Electrical'
  WHEN value.name IN ('Pipe fitting', 'Bathroom plumbing') THEN 'Plumbing'
  WHEN value.name IN ('Furniture carpentry', 'Site carpentry') THEN 'Carpentry'
  WHEN value.name IN ('House cleaning', 'Hotel housekeeping') THEN 'Cleaning & Housekeeping'
  WHEN value.name IN ('Masonry', 'Painter') THEN 'Construction'
  WHEN value.name IN ('Kitchen helper', 'Cook', 'Waiter') THEN 'Hospitality'
  WHEN value.name IN ('Delivery driver', 'Warehouse assistant') THEN 'Driving & Logistics'
  WHEN value.name = 'Farm labourer' THEN 'Agriculture'
  WHEN value.name = 'Office assistant' THEN 'Office Support'
  ELSE 'Technicians'
END
ON CONFLICT (name, category_id) DO NOTHING;
