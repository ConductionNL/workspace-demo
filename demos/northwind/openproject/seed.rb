# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Northwind's data in OpenProject, run once at image build by install.sh:
#   bundle exec rails runner /demo/seed.rb
# All names and data are made up.

# The operator's local admin: admin, with the demo password, no forced change.
admin = User.find_by!(login: "admin")
admin.password = admin.password_confirmation = ENV.fetch("DEMO_PASSWORD", "Northwind-demo-2026!")
admin.force_password_change = false
# OpenProject sends a user on the first sign-in to the onboarding tour, which
# covers every page with its overlay. The demo's accounts have signed in before.
admin.first_login = false if admin.has_attribute?(:first_login)
admin.save!
puts "admin: password set"

# No welcome tour or onboarding modal on the first visit of the demo.
Setting.welcome_on_homescreen = false if Setting.respond_to?(:welcome_on_homescreen=)
# Weeks start on Monday, as the calendar and Gantt boards draw them.
Setting.start_of_week = 1

# The people of the film: local accounts with the demo password and the same
# login as in Keycloak. All names are made up.
PASSWORD = ENV.fetch("DEMO_PASSWORD", "Northwind-demo-2026!")
people = {
  "olivia.brandt" => ["Olivia", "Brandt", "olivia@northwind-projects.test"],
  "tom.achterberg" => ["Tom", "Achterberg", "tom@northwind-projects.test"],
  "priya.raman" => ["Priya", "Raman", "priya@northwind-projects.test"]
}.to_h do |login, (firstname, lastname, mail)|
  user = User.find_or_initialize_by(login:)
  user.assign_attributes(firstname:, lastname:, mail:, status: User.statuses[:active], language: "en")
  user.password = user.password_confirmation = PASSWORD
  user.force_password_change = false
  user.first_login = false if user.has_attribute?(:first_login)
  user.save!
  # The boards show Amsterdam times, such as the rollout review at 14:00.
  user.pref.update!(time_zone: "Europe/Amsterdam")
  [login, user]
end
olivia, tom, priya = people.values_at("olivia.brandt", "tom.achterberg", "priya.raman")
puts "people: #{people.keys.join(', ')}"

# The project of the film and the stage boards (OpWorkPackages, OpWorkPackageNextcloud).
project = Project.find_or_initialize_by(identifier: "northwind-rollout-voorbeeldzaken")
project.assign_attributes(name: "Northwind rollout Voorbeeldzaken", workspace_type: "project", public: false, active: true,
                          description: "The rollout of Nextcloud and OpenProject for the Ministerie van Voorbeeldzaken.")
project.enabled_module_names = %w[work_package_tracking gantt board_view calendar_view team_planner_view
                                  meetings wiki costs members news]
project.save!
types = Type.where(name: %w[Task Feature Bug Milestone Epic])
types.each do |type|
  project.project_types.find_or_create_by!(type:) { |row| row.variant = type.default_variant }
end

admin_role = ProjectRole.find_by!(name: "Project admin")
member_role = ProjectRole.find_by!(name: "Member")
{ olivia => admin_role, tom => member_role, priya => member_role }.each do |user, role|
  next if Member.exists?(project:, principal: user)

  Member.create!(project:, principal: user, roles: [role])
end

# The statuses of the boards that OpenProject's seed does not have.
statuses = {
  "new" => Status.find_by!(name: "New"),
  "in development" => Status.find_or_create_by!(name: "In development") { |s| s.position = 8 },
  "in review" => Status.find_or_create_by!(name: "In review") { |s| s.position = 9 },
  "on hold" => Status.find_by!(name: "On hold"),
  "needs clarification" => Status.find_or_create_by!(name: "Needs clarification") { |s| s.position = 10 }
}
# The roles may move a work package from and to the new statuses, for the project's types.
added = statuses.values_at("in development", "in review", "needs clarification")
pairs = Status.all.to_a.product(added) + added.product(Status.all.to_a)
types.each do |type|
  ProjectRole.where(builtin: ProjectRole::NON_BUILTIN).find_each do |role|
    pairs.each do |from, to|
      next if from == to

      Workflow.find_or_create_by!(type_variant: type.default_variant, role:, old_status: from, new_status: to)
    end
  end
end

version = Version.find_or_create_by!(project:, name: "16.5") { |v| v.effective_date = Date.new(2026, 10, 30) }
category = Category.find_or_create_by!(project:, name: "Nextcloud integration")
normal = IssuePriority.find_by!(name: "Normal")
high = IssuePriority.find_by!(name: "High")

DESCRIPTION_58412 = <<~MARKDOWN
  When a project goes live for the Ministerie van Voorbeeldzaken, every work package needs a folder in Nextcloud without someone creating it by hand. The folder is made from the project template, named after the id and subject of the work package, and shared with the project members. People in Voorbeeldzaken work in Files and in OpenProject at the same time, so the link has to survive a rename on either side (the failing case is #58102).

  **Scope for 16.5**

  - Create the folder from the project template when a work package is created
  - Share the folder with the members of the project, read and write
  - Keep the link when the folder is renamed in Nextcloud
  - Keep the link when the subject of the work package changes
  - Show the folder in the Files tab with its file count and size

  Out of scope: moving the phase 1 folders that Voorbeeldzaken still keeps on their own server. That waits for the mail archive question in the thread with Bas Hendriks. The rollout itself is planned for 2 November, so this work package must be in review by the Voorbeeldzaken review on Thursday 15 October.
MARKDOWN

# id, type, subject, status, assignee, priority, start, due, and for #58412 the rest of its page.
work_packages = [
  [57990, "Epic", "Release 16.5 scope", "in review", olivia, normal, "2026-10-05", "2026-10-23", { estimated_hours: 24 }],
  [58102, "Bug", "Folder link breaks on rename", "on hold", priya, normal, nil, nil],
  [58231, "Bug", "Gantt PDF export drops trailing columns", "in development", priya, high, "2026-10-07", "2026-10-14",
   { estimated_hours: 16 }],
  [58301, "Task", "Quote for project lead training Kassel", "needs clarification", olivia, normal, "2026-10-09", "2026-10-16"],
  [58390, "Feature", "Single sign-on through Keycloak", "in review", tom, normal, "2026-10-12", "2026-10-23",
   { estimated_hours: 16 }],
  [58412, "Feature", "Link Nextcloud project folders on rollout", "in development", tom, normal, "2026-10-05", "2026-10-30",
   { responsible: olivia, description: DESCRIPTION_58412, category:, estimated_hours: 40, remaining_hours: 16,
     done_ratio: 60 }],
  [58440, "Task", "Send OIDC client settings to the ministry", "new", tom, normal, "2026-10-12", "2026-10-16"],
  [58441, "Task", "Kick-off agenda for phase 2", "new", olivia, normal, "2026-10-12", "2026-10-15"],
  [58455, "Task", "Prepare demo for Malmo Energi", "new", olivia, high, "2026-10-08", "2026-10-13"]
]
connection = ActiveRecord::Base.connection
work_packages.each do |id, type, subject, status, assignee, priority, start, due, extra|
  next if WorkPackage.exists?(id)

  # The ids of the film: the next id of the table is set just below each one.
  connection.execute("SELECT setval('work_packages_id_seq', #{id - 1})")
  wp = WorkPackage.new(project:, type: Type.find_by!(name: type), subject:, status: statuses.fetch(status),
                       author: olivia, assigned_to: assignee, priority:,
                       start_date: start && Date.parse(start), due_date: due && Date.parse(due), **(extra || {}))
  wp.save!(validate: false)
  raise "#{subject} got id #{wp.id}, not #{id}" unless wp.id == id
end
connection.execute("SELECT setval('work_packages_id_seq', (SELECT MAX(id) FROM work_packages))")
wp = WorkPackage.find(58412)
WorkPackageVersion.find_or_create_by!(work_package: wp, version:, kind: "target")
Relation.find_or_create_by!(from: wp, to: WorkPackage.find(58102), relation_type: Relation::TYPE_RELATES)
[olivia, priya].each { |user| Watcher.find_or_create_by!(watchable: wp, user:) }
puts "project #{project.identifier}: #{project.work_packages.count} work packages, ##{wp.id} #{wp.subject}"

# Bas Hendriks of the ministry: a guest of the rollout review, who sees the project and its meetings only.
bas = User.find_or_initialize_by(login: "bas.hendriks")
bas.assign_attributes(firstname: "Bas", lastname: "Hendriks", mail: "bas@voorbeeldzaken.test",
                      status: User.statuses[:active], language: "en")
bas.password = bas.password_confirmation = PASSWORD
bas.force_password_change = false
bas.save!
reader_role = ProjectRole.find_by(name: "Reader") || member_role
Member.create!(project:, principal: bas, roles: [reader_role]) unless Member.exists?(project:, principal: bas)

wps = WorkPackage.where(id: [57990, 58102, 58231, 58301, 58390, 58412, 58440, 58441, 58455]).index_by(&:id)

# OpBoards: the status board, one column per status in the order of the board.
unless Boards::Grid.exists?(project:, name: "Status board")
  widgets = statuses.values.each_with_index.map do |status, i|
    query = Query.new_default(project:, user: olivia)
    query.public = true
    query.name = status.name
    query.add_filter("status_id", "=", [status.id])
    query.sort_criteria = [[:manual_sorting, "asc"]]
    query.save!
    Grids::Widget.new(start_row: 1, end_row: 2, start_column: i + 1, end_column: i + 2, identifier: "work_package_query",
                      options: { query_id: query.id, filters: [{ status: { operator: "=", values: [status.id.to_s] } }] })
  end
  Boards::Grid.create!(project:, name: "Status board", widgets:, column_count: widgets.count, row_count: 1,
                       options: { "type" => "action", "attribute" => "status", "highlightingMode" => "priority" })
end
board = Boards::Grid.find_by!(project:, name: "Status board")

# OpCalendar: a saved calendar view. OpTeamPlanner is not seeded: OpenProject's team planner needs its
# Enterprise plan, which the demo does not have.
calendar_query = Query.joins(:views).find_by(project:, name: "Calendar", views: { type: "work_packages_calendar" })
unless calendar_query
  calendar_query = Query.new(project:, user: olivia, name: "Calendar", public: true, include_subprojects: true)
  calendar_query.save!(validate: false)
  View.create!(type: "work_packages_calendar", query: calendar_query)
end

# OpMeetings: the rollout review of Thursday 15 October, and the weekly review a week later.
def demo_meeting(project, title, start, author)
  Meeting.find_or_create_by!(project:, title:) do |meeting|
    meeting.author = author
    meeting.start_time = Time.find_zone!("Europe/Amsterdam").parse(start)
    meeting.duration = 1.0
    meeting.location = "Online, Nextcloud Talk"
  end
end
review = demo_meeting(project, "Rollout review Voorbeeldzaken, phase 2", "2026-10-15 14:00", tom)
demo_meeting(project, "Weekly review", "2026-10-22 14:00", tom)
{ olivia => :accepted, tom => :accepted, priya => :accepted, bas => :needs_action }.each do |user, status|
  MeetingParticipant.find_or_create_by!(meeting: review, user:) do |participant|
    participant.invited = true
    participant.participation_status = status
  end
end
# title or work package, minutes, notes, presenter, outcome
agenda = [
  ["Welcome and goals of phase 2", 5, "Confirm the scope for 2 November and who signs off.", olivia, nil],
  [58412, 15, "Demo of the folder link on the Voorbeeldzaken test instance. Bas asked whether the mail archive " \
              "can stay on their server.", tom,
   "Not a blocker: the link stores a reference, the mail stays in the Voorbeeldzaken mailbox. Go for 2 November."],
  [58231, 10, "Fix is in review, Kassel waits for it in 16.5.", priya, nil],
  [58390, 15, "Realm export received, client settings go to Voorbeeldzaken this week.", tom,
   "Voorbeeldzaken sends the redirect URIs by Friday 16 October."],
  [58441, 10, "The department head asked for an afternoon slot.", olivia, "Kick-off moves to Monday 2 November, 14:00."]
]
if review.agenda_items.empty?
  agenda.each do |subject, minutes, notes, presenter, outcome|
    wp = subject.is_a?(Integer) ? wps.fetch(subject) : nil
    item = MeetingAgendaItem.create!(meeting: review, author: tom, presenter:, notes:, duration_in_minutes: minutes,
                                     item_type: wp ? :work_package : :simple, title: wp ? nil : subject,
                                     work_package: wp)
    MeetingOutcome.create!(meeting_agenda_item: item, author: olivia, kind: :information, notes: outcome) if outcome
  end
end

# OpWiki: the phase 2 rollout plan, with the three pages it lists as related.
Wiki.create!(project:, start_page: "Phase 2 rollout plan") unless Wiki.exists?(project:)
wiki = project.reload.wiki
PLAN = <<~MARKDOWN
  Phase 2 brings all departments of the Ministerie van Voorbeeldzaken onto OpenProject and Nextcloud on **Monday 2 November 2026**. Sign-in goes through the Keycloak of the ministry realm, and every project gets a linked folder in Nextcloud so files stay in one place. This page is the plan of record; the agenda for the weekly review lives in Meetings.

  ## Scope

  - Single sign-on for 1,200 users, tracked in #58390.
  - Project folders linked from Nextcloud, tracked in #58412.
  - Mail archive stays on the Voorbeeldzaken server; the link stores a reference only.

  ###58412

  ## Go-live by site

  | Site | Users | Go-live | Owner |
  | --- | --- | --- | --- |
  | Hôtel de Ville | 420 | 2 Nov 2026 | Bas Hendriks |
  | Urbanisme | 310 | 2 Nov 2026 | Bas Hendriks |
  | Services techniques | 290 | 9 Nov 2026 | Tom Achterberg |
  | Bibliothèques | 180 | 16 Nov 2026 | Olivia Brandt |

  ## Open questions

  Voorbeeldzaken sends the redirect URIs for the Keycloak client by Friday 16 October. The kick-off moves to the afternoon on request of the department head; see #58441.
MARKDOWN
plan = WikiPage.find_by(wiki:, title: "Phase 2 rollout plan") ||
       WikiPage.create!(wiki:, title: "Phase 2 rollout plan", author: olivia, text: PLAN)
{
  "Sites and dates" => "The go-live date and owner of every site, as agreed with Voorbeeldzaken.",
  "Meeting notes" => "Notes of the weekly rollout review. The agenda of each review lives in Meetings.",
  "How we work" => "Work packages for every change, a linked Nextcloud folder for every project, reviews on Thursday."
}.each do |title, text|
  WikiPage.find_by(wiki:, title:) || WikiPage.create!(wiki:, title:, parent: plan, author: olivia, text:)
end

# OpTimeCosts: the hours on four work packages, 27 h of them in October, at the project hourly rate of € 90.
[olivia, tom, priya].each do |user|
  DefaultHourlyRate.find_or_create_by!(user:, valid_from: Date.new(2026, 1, 1)) { |rate| rate.rate = 90 }
end
activity = ->(name) { TimeEntryActivity.find_by!(name:) }
time_entries = [
  [58412, "2026-10-09", tom, "Development", "Folder link on rollout, first pass", 6.0],
  [58412, "2026-10-08", tom, "Specification", "Rollout plan phase 2 reviewed with Voorbeeldzaken", 3.5],
  [58412, "2026-10-06", olivia, "Management", "Planning call with Bas Hendriks", 1.5],
  [58231, "2026-10-10", priya, "Development", "Reproduced with the Kassel export", 4.0],
  [58231, "2026-10-09", priya, "Testing", "Export of 14 weeks compared page by page", 2.0],
  [57990, "2026-10-09", olivia, "Management", "Scope review with Tom", 2.0],
  [57990, "2026-10-07", tom, "Specification", "Scope draft for 16.5", 5.0],
  [58390, "2026-10-09", tom, "Development", "Keycloak realm export checked for Voorbeeldzaken", 3.0],
  # September: the 34 h before this month, so the project shows 61 h of 96 h spent.
  [58412, "2026-09-29", tom, "Development", "Folder template and naming", 12.0],
  [58390, "2026-09-30", tom, "Specification", "Keycloak client design", 8.0],
  [57990, "2026-09-28", olivia, "Management", "Scope workshop phase 2", 6.0],
  [58231, "2026-09-30", priya, "Testing", "Gantt export regression set", 8.0]
]
time_entries.each do |id, date, user, name, comments, hours|
  next if TimeEntry.exists?(entity: wps.fetch(id), user:, spent_on: date, comments:)

  TimeEntry.create!(project:, entity: wps.fetch(id), user:, logged_by: user, spent_on: Date.parse(date), hours:,
                    comments:, activity: activity.call(name))
end

puts "boards: /projects/#{project.identifier}/boards/#{board.id}"
puts "calendar: /projects/#{project.identifier}/calendars/#{calendar_query.id}"
puts "meeting: /projects/#{project.identifier}/meetings/#{review.id}"
puts "wiki: /projects/#{project.identifier}/wiki/#{plan.slug}"
puts "time and costs: #{TimeEntry.where(project:).count} entries, #{TimeEntry.where(project:).sum(:hours)} h"
