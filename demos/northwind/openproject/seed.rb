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
types = Type.where(name: %w[Task Feature Bug Milestone])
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
  [58102, "Bug", "Folder link breaks on rename", "on hold", priya, normal, nil, nil],
  [58231, "Bug", "Gantt PDF export drops trailing columns", "in development", priya, high, "2026-10-07", "2026-10-14"],
  [58301, "Task", "Quote for project lead training Kassel", "needs clarification", olivia, normal, "2026-10-09", "2026-10-16"],
  [58390, "Feature", "Single sign-on through Keycloak", "in review", tom, normal, "2026-10-12", "2026-10-23"],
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
