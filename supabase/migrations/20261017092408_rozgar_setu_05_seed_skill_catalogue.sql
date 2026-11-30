/*
  Rozgar Setu — Starter Skill Catalogue Seed

  Purpose:
  - Add common Indian workforce categories and starter skills.
  - Preserve existing catalogue entries using ON CONFLICT DO NOTHING.
  - Do not delete, replace, or deactivate existing administrator-managed data.

  Prerequisites:
  - public.skill_categories has a UNIQUE constraint/index on (name).
  - public.skills has a UNIQUE constraint/index on (name, category_id).
  - Column names match the schema used by the application.

  Run in Supabase SQL Editor as an authorized database operator.
  This seed does not change RLS policies or grant permissions.
*/

BEGIN;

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
JOIN public.skill_categories AS categories
  ON categories.name = CASE
    WHEN value.name IN (
      'Domestic electrician', 'Industrial electrician', 'Solar installation'
    ) THEN 'Electrical'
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

COMMIT;

/*
  Validation queries (run separately if desired):

  SELECT id, name, sort_order
  FROM public.skill_categories
  ORDER BY sort_order, name;

  SELECT c.name AS category, s.name AS skill, s.description
  FROM public.skills AS s
  JOIN public.skill_categories AS c ON c.id = s.category_id
  WHERE c.name IN (
    'Electrical', 'Plumbing', 'Carpentry', 'Cleaning & Housekeeping',
    'Construction', 'Hospitality', 'Driving & Logistics', 'Agriculture',
    'Office Support', 'Technicians'
  )
  ORDER BY c.sort_order, s.name;

  Security note:
  RLS policies govern API access, but SQL Editor execution uses the database
  operator's privileges. Keep catalogue write permissions restricted to admins
  or trusted server-side operations. Verify the referenced UNIQUE constraints
  exist; ON CONFLICT targets require matching unique constraints/indexes.
*/
