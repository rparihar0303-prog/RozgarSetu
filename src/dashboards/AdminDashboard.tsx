import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BriefcaseBusiness,
  Building2,
  FileCheck2,
  UserRound,
  Users,
} from 'lucide-react';

import { supabase } from '../lib/supabase';
import { Badge, Empty, PageIntro, Section, Stat } from '../shared';

type AdminMetrics = {
  users: number;
  workers: number;
  employers: number;
  jobs: number;
  complaints: number;
  certificates: number;
};

type AdminRecord = Record<string, unknown>;

const ADMIN_TABLES = [
  'profiles',
  'worker_profiles',
  'employers',
  'jobs',
  'complaints',
  'certificates',
] as const;

const ADMIN_LIST_CONFIG: Record<string, [table: string, columns: string]> = {
  users: [
    'profiles',
    'id, display_name, role, city, account_status, created_at',
  ],
  jobs: ['jobs', 'id, title, city, status, urgent, created_at'],
  bookings: [
    'bookings',
    'id, service_title, status, scheduled_start, agreed_amount, created_at',
  ],
  complaints: [
    'complaints',
    'id, complaint_category, status, description, created_at',
  ],
  certificates: [
    'certificates',
    'id, title, issuing_organisation, verification_status, created_at',
  ],
  categories: [
    'skill_categories',
    'id, name, description, active, sort_order, created_at',
  ],
  audit: ['audit_logs', 'id, action, entity_type, created_at'],
};

const ADMIN_SECTION_LABELS: Record<string, string> = {
  users: 'Users',
  jobs: 'Jobs',
  bookings: 'Bookings',
  complaints: 'Complaints',
  certificates: 'Certificates',
  categories: 'Skill categories',
  audit: 'Audit logs',
};

/**
 * Shows high-level counts for the administrator dashboard.
 */
export function AdminOverview() {
  const [metrics, setMetrics] = useState<AdminMetrics>({
    users: 0,
    workers: 0,
    employers: 0,
    jobs: 0,
    complaints: 0,
    certificates: 0,
  });

  useEffect(() => {
    const client = supabase;

    if (!client) {
      return;
    }

    let cancelled = false;

    const loadMetrics = async () => {
      const results = await Promise.all(
        ADMIN_TABLES.map((table) =>
          client.from(table).select('id', { count: 'exact', head: true }),
        ),
      );

      if (cancelled) {
        return;
      }

      setMetrics({
        users: results[0]?.count ?? 0,
        workers: results[1]?.count ?? 0,
        employers: results[2]?.count ?? 0,
        jobs: results[3]?.count ?? 0,
        complaints: results[4]?.count ?? 0,
        certificates: results[5]?.count ?? 0,
      });
    };

    void loadMetrics().catch((error: unknown) => {
      console.error('Unable to load admin metrics:', error);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageIntro
        eyebrow="Platform control"
        title="A clear view of Rozgar Setu."
        text="Review live records and keep sensitive decisions inside the administrator workspace."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label="Registered users"
          value={metrics.users}
          icon={<Users />}
        />
        <Stat
          label="Worker profiles"
          value={metrics.workers}
          icon={<UserRound />}
          tone="blue"
        />
        <Stat
          label="Employers"
          value={metrics.employers}
          icon={<Building2 />}
          tone="amber"
        />
        <Stat
          label="Job posts"
          value={metrics.jobs}
          icon={<BriefcaseBusiness />}
        />
        <Stat
          label="Complaints"
          value={metrics.complaints}
          icon={<AlertCircle />}
          tone="red"
        />
        <Stat
          label="Certificates"
          value={metrics.certificates}
          icon={<FileCheck2 />}
          tone="blue"
        />
      </div>
    </>
  );
}

type AdminListProps = {
  kind: string;
};

/**
 * Displays database records for the section selected in the admin sidebar.
 */
export function AdminList({ kind }: AdminListProps) {
  const [items, setItems] = useState<AdminRecord[]>([]);
  const config = ADMIN_LIST_CONFIG[kind];
  const sectionLabel = ADMIN_SECTION_LABELS[kind] ?? 'Records';

  useEffect(() => {
    const client = supabase;

    if (!client || !config) {
      setItems([]);
      return;
    }

    let cancelled = false;

    const loadRecords = async () => {
      const [table, columns] = config;

      const { data, error } = await client
        .from(table)
        .select(columns)
        .order('created_at', { ascending: false })
        .limit(100);

      if (cancelled) {
        return;
      }

      if (error) {
        console.error(
          `Unable to load ${sectionLabel.toLowerCase()}:`,
          error,
        );
        setItems([]);
        return;
      }

      setItems((data ?? []) as unknown as AdminRecord[]);
    };

    void loadRecords().catch((error: unknown) => {
      console.error(
        `Unable to load ${sectionLabel.toLowerCase()}:`,
        error,
      );

      if (!cancelled) {
        setItems([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [kind, config, sectionLabel]);

  return (
    <>
      <PageIntro
        eyebrow="Administrator"
        title={sectionLabel}
        text="Review current records from the live platform database."
      />

      <Section title={sectionLabel}>
        {items.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-muted">
                  <th className="pb-3 pr-4">Primary detail</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3">Created</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item) => {
                  const primaryDetail =
                    item.display_name ??
                    item.title ??
                    item.service_title ??
                    item.complaint_category ??
                    item.name ??
                    item.action ??
                    'Record';

                  const secondaryDetail =
                    item.role ??
                    item.city ??
                    item.issuing_organisation ??
                    item.entity_type ??
                    '';

                  const status =
                    item.account_status ??
                    item.status ??
                    item.verification_status ??
                    (item.active ? 'active' : 'inactive');

                  const statusText = String(status);
                  const isPositiveStatus =
                    statusText === 'active' ||
                    statusText === 'approved' ||
                    statusText === 'published';

                  return (
                    <tr
                      key={String(item.id)}
                      className="border-b border-slate-50"
                    >
                      <td className="py-4 pr-4 font-semibold text-navy">
                        {String(primaryDetail)}
                        <span className="block text-xs font-normal text-muted">
                          {String(secondaryDetail)}
                        </span>
                      </td>

                      <td className="py-4 pr-4">
                        <Badge tone={isPositiveStatus ? 'teal' : 'amber'}>
                          {statusText}
                        </Badge>
                      </td>

                      <td className="py-4 text-muted">
                        {item.created_at
                          ? new Date(
                              String(item.created_at),
                            ).toLocaleDateString('en-IN')
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={`No ${sectionLabel.toLowerCase()} found`}
            text="Live records will appear here when they are created."
          />
        )}
      </Section>
    </>
  );
}
