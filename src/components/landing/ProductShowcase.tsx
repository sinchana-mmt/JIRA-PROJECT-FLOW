"use client";

import { useState } from "react";
import {
  LayoutDashboard,
  FolderKanban,
  Columns3,
  BarChart3,
  Users,
  CalendarClock,
  Search,
  Bell,
  Plus,
  Flag,
  CheckCircle2,
  Clock,
  MessageSquare,
} from "lucide-react";

type WorkspacePanel = "all" | "projects" | "kanban" | "analytics";

const SIDEBAR_ITEMS: { id: WorkspacePanel; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "all", label: "Dashboard Overview", icon: LayoutDashboard },
  { id: "projects", label: "Project List", icon: FolderKanban },
  { id: "kanban", label: "Kanban Board", icon: Columns3 },
  { id: "analytics", label: "Progress Charts", icon: BarChart3 },
];

const PROJECT_LIST = [
  {
    code: "PF-WEB",
    name: "Customer Portal Redesign",
    lead: "Ananya R.",
    tasks: "28/34",
    progress: 82,
    due: "Jan 18",
    status: "On Track",
    statusColor: "bg-success/12 text-success border-success/35",
  },
  {
    code: "PF-API",
    name: "Billing Service Migration",
    lead: "Marcus K.",
    tasks: "19/30",
    progress: 63,
    due: "Jan 25",
    status: "Active",
    statusColor: "bg-secondary text-foreground border-border",
  },
  {
    code: "PF-MOB",
    name: "Field Ops Mobile App",
    lead: "Sonia P.",
    tasks: "11/24",
    progress: 46,
    due: "Feb 04",
    status: "At Risk",
    statusColor: "bg-warning/15 text-foreground border-warning/45",
  },
] as const;

const KANBAN_COLUMNS = [
  {
    name: "To Do",
    dot: "bg-muted-foreground",
    count: 2,
    cards: [
      {
        key: "PF-301",
        title: "Define Q1 role permissions matrix",
        priority: "Medium",
        priorityStyle: "bg-secondary text-foreground border-border",
        assignee: "DR",
        comments: 3,
      },
      {
        key: "PF-304",
        title: "Audit invoice webhook retries",
        priority: "Low",
        priorityStyle: "bg-secondary text-muted-foreground border-border",
        assignee: "MK",
        comments: 1,
      },
    ],
  },
  {
    name: "In Progress",
    dot: "bg-secondary0",
    count: 2,
    cards: [
      {
        key: "PF-289",
        title: "Build sprint burndown export",
        priority: "High",
        priorityStyle: "bg-destructive/12 text-destructive border-destructive/35",
        assignee: "AR",
        comments: 5,
      },
      {
        key: "PF-295",
        title: "Implement task comment mentions",
        priority: "High",
        priorityStyle: "bg-destructive/12 text-destructive border-destructive/35",
        assignee: "SP",
        comments: 4,
      },
    ],
  },
  {
    name: "Done",
    dot: "bg-success",
    count: 2,
    cards: [
      {
        key: "PF-276",
        title: "Finalize workspace invite flow",
        priority: "Medium",
        priorityStyle: "bg-secondary text-foreground border-border",
        assignee: "AR",
        comments: 6,
      },
      {
        key: "PF-281",
        title: "Configure deadline alert rules",
        priority: "High",
        priorityStyle: "bg-destructive/12 text-destructive border-destructive/35",
        assignee: "MK",
        comments: 2,
      },
    ],
  },
] as const;

const WEEKLY_PROGRESS = [
  { day: "Mon", completed: 14, planned: 18 },
  { day: "Tue", completed: 19, planned: 22 },
  { day: "Wed", completed: 23, planned: 24 },
  { day: "Thu", completed: 17, planned: 20 },
  { day: "Fri", completed: 25, planned: 26 },
] as const;

const RECENT_ACTIVITY = [
  {
    actor: "Ananya Rao",
    action: "completed task PF-276",
    time: "8m ago",
    icon: CheckCircle2,
    iconColor: "text-success",
  },
  {
    actor: "Sonia Patel",
    action: "commented on PF-295",
    time: "24m ago",
    icon: MessageSquare,
    iconColor: "text-accent",
  },
  {
    actor: "Marcus Kim",
    action: "updated deadline for PF-API",
    time: "1h ago",
    icon: Clock,
    iconColor: "text-accent",
  },
] as const;

/**
 * Realistic full-app product preview demonstrating ProjectFlow's workspace UI.
 * Displays sample illustrative data across sidebar, overview, projects, Kanban,
 * task priorities, progress charts, and activity log.
 */
export function ProductShowcase() {
  const [activePanel, setActivePanel] = useState<WorkspacePanel>("all");

  const highlightRing = (panel: WorkspacePanel) =>
    activePanel === panel
      ? "ring-2 ring-ring/70 border-accent/55"
      : "border-border";

  return (
    <section
      id="solutions"
      className="border-b border-border bg-background py-16 sm:py-20 lg:py-24 scroll-mt-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-accent/45 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
            Product Workspace
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Built for Clarity Across Every Team and Sprint
          </h2>
          <p className="mt-3 text-base text-muted-foreground sm:text-lg">
            Explore how administrators and employees collaborate inside one
            cohesive interface—from high-level project tracking to daily Kanban
            execution.
          </p>
        </div>

        {/* Realistic Application Shell */}
        <div className="mt-12 overflow-hidden rounded-2xl border border-border bg-white shadow-2xl shadow-primary/10">
          {/* App Top Utility Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-primary px-4 py-3 text-white sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-destructive/12" />
                <span className="h-2.5 w-2.5 rounded-full bg-warning/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-success/15" />
              </div>
              <div className="h-4 w-px bg-secondary" aria-hidden="true" />
              <span className="font-mono text-xs text-muted-foreground/60">
                app.projectflow / engineering-workspace
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-2 rounded-lg border border-border bg-primary/80 px-3 py-1.5 text-xs text-muted-foreground/80">
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Search tasks, projects...</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-white">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Task
              </span>
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-primary text-muted-foreground/60"
                aria-hidden="true"
              >
                <Bell className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Sidebar Navigation */}
            <aside
              aria-label="Product showcase sidebar navigation"
              className="border-b border-border bg-background p-4 lg:col-span-3 lg:border-r lg:border-b-0 xl:col-span-2"
            >
              <div className="mb-3 flex items-center justify-between lg:block">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  Workspace Menu
                </p>
                <span className="text-[11px] font-medium text-accent lg:hidden">
                  Tap to highlight
                </span>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePanel === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActivePanel(item.id)}
                      className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        isActive
                          ? "bg-primary text-white shadow-xs"
                          : "text-muted-foreground hover:bg-white hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Static workspace links for realistic sidebar depth */}
              <div className="mt-5 hidden border-t border-border pt-4 lg:block">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  Team Views
                </p>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                    <Users className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                    <span>18 Active Members</span>
                  </li>
                  <li className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                    <CalendarClock className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                    <span>Sprint 14 • 5d left</span>
                  </li>
                </ul>
              </div>
            </aside>

            {/* Main Showcase Content */}
            <div className="space-y-5 bg-white p-4 sm:p-6 lg:col-span-9 xl:col-span-10">
              {/* Dashboard Overview KPI Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-border bg-background p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">Active Projects</p>
                  <p className="mt-1 text-xl font-bold text-foreground">12</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">Sprint Velocity</p>
                  <p className="mt-1 text-xl font-bold text-accent">94%</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">High Priority</p>
                  <p className="mt-1 text-xl font-bold text-destructive">8 Tasks</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">Due This Week</p>
                  <p className="mt-1 text-xl font-bold text-foreground">14</p>
                </div>
              </div>

              {/* Project List & Progress Charts + Activity */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Project List */}
                <div
                  className={`rounded-xl border bg-white p-4 transition-all xl:col-span-7 ${highlightRing(
                    "projects"
                  )}`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground">Active Project List</h3>
                    <span className="font-mono text-[11px] text-muted-foreground/80">
                      Sample portfolio
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {PROJECT_LIST.map((project) => (
                      <div
                        key={project.code}
                        className="flex flex-col gap-2.5 rounded-xl border border-border bg-background p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-accent">
                              {project.code}
                            </span>
                            <span className="truncate text-xs font-bold text-foreground">
                              {project.name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Lead: {project.lead} • Tasks: {project.tasks} • Due {project.due}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 sm:shrink-0">
                          <div className="w-24">
                            <div className="flex justify-between text-[10px] font-semibold text-muted-foreground">
                              <span>Progress</span>
                              <span>{project.progress}%</span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                              <div
                                className="h-full rounded-full bg-accent"
                                style={{ width: `${project.progress}%` }}
                              />
                            </div>
                          </div>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${project.statusColor}`}
                          >
                            {project.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Progress Chart & Recent Activity */}
                <div className="space-y-5 xl:col-span-5">
                  {/* Weekly Progress Chart */}
                  <div
                    className={`rounded-xl border bg-white p-4 transition-all ${highlightRing(
                      "analytics"
                    )}`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-foreground">
                        Weekly Task Progress
                      </h3>
                      <span className="text-[11px] font-medium text-success">
                        +18% vs last week
                      </span>
                    </div>

                    <div className="grid grid-cols-5 items-end gap-2.5 pt-2">
                      {WEEKLY_PROGRESS.map((bar) => {
                        const plannedHeight = Math.round((bar.planned / 28) * 100);
                        const completedHeight = Math.round((bar.completed / 28) * 100);
                        return (
                          <div key={bar.day} className="flex flex-col items-center gap-1.5">
                            <div className="relative flex h-24 w-full max-w-[34px] items-end justify-center rounded-lg bg-secondary p-1">
                              <div
                                className="w-full rounded-md bg-accent/15"
                                style={{ height: `${plannedHeight}%` }}
                              />
                              <div
                                className="absolute right-1 bottom-1 left-1 rounded-md bg-gradient-to-t from-secondary to-background"
                                style={{ height: `${completedHeight}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] font-medium text-muted-foreground">
                              {bar.day}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Recent Activity */}
                  <div className="rounded-xl border border-border bg-white p-4">
                    <h3 className="mb-2.5 text-sm font-bold text-foreground">
                      Recent Activity
                    </h3>
                    <ul className="space-y-2">
                      {RECENT_ACTIVITY.map((event) => {
                        const Icon = event.icon;
                        return (
                          <li
                            key={`${event.actor}-${event.time}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <Icon
                                className={`h-3.5 w-3.5 shrink-0 ${event.iconColor}`}
                                aria-hidden="true"
                              />
                              <p className="truncate text-foreground/85">
                                <span className="font-semibold text-foreground">
                                  {event.actor}
                                </span>{" "}
                                {event.action}
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-[10px] text-muted-foreground/80">
                              {event.time}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Kanban Board with Task Priorities */}
              <div
                className={`rounded-xl border bg-background p-4 transition-all ${highlightRing(
                  "kanban"
                )}`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground">
                      Kanban Board &amp; Task Priorities
                    </h3>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-foreground">
                      Sprint 14
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <Flag className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                    <span>Priority tags: High, Medium, Low</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {KANBAN_COLUMNS.map((col) => (
                    <div
                      key={col.name}
                      className="rounded-xl border border-border bg-white p-3"
                    >
                      <div className="mb-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                          <span className="text-xs font-bold text-foreground">
                            {col.name}
                          </span>
                        </div>
                        <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                          {col.count}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {col.cards.map((card) => (
                          <div
                            key={card.key}
                            className="rounded-lg border border-border bg-background p-2.5 transition-colors hover:border-accent/60 hover:bg-white"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-semibold text-accent">
                                {card.key}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${card.priorityStyle}`}
                              >
                                {card.priority}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs font-semibold text-foreground">
                              {card.title}
                            </p>
                            <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                                {card.comments}
                              </span>
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-white">
                                {card.assignee}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
