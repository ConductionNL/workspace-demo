# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Fills OpenProject for the snapshot: the Nextcloud demo users with the same
# login and password, and the project Gemeente Zuiddrecht with work packages.
# Runs once with `rails runner seed.rb users.json password`.

require "json"

people = JSON.parse(File.read(ARGV.fetch(0)))
password = ARGV.fetch(1)
admin = User.find_by!(login: "admin")

# The snapshot has no mail server; deleting a project would mail its members.
ActionMailer::Base.perform_deliveries = false

# The demo projects of the standard seed would put admin's work in front of everyone.
Project.where.not(identifier: "zuiddrecht").find_each do |project|
  Projects::DeleteService.new(user: admin, model: project).call
end

users = people.to_h do |person|
  first, *rest = person.fetch("name").split
  user = User.find_by(login: person.fetch("id")) || User.new(login: person.fetch("id"))
  user.firstname = first
  user.lastname = rest.join(" ").presence || first
  user.mail = person.fetch("email")
  user.language = "en"
  user.status = :active
  user.force_password_change = false
  user.password = password
  user.password_confirmation = password
  user.save!
  [user.login, user]
end

project = Project.find_by(identifier: "zuiddrecht") || Projects::CreateService.new(user: admin).call(
  name: "Gemeente Zuiddrecht",
  identifier: "zuiddrecht",
  workspace_type: "project",
  public: false,
  description: "Werk van de afdeling Vergunningen en het project Havenpark."
).tap { |result| raise result.errors.full_messages.join(", ") unless result.success? }.result
project.enabled_module_names = %w[work_package_tracking gantt board_view calendar_view storages]
project.save!
Type.where(name: ["Task", "Milestone", "Summary task"]).find_each do |type|
  ProjectType.find_or_create_by!(project:, type:) { |link| link.variant = type.default_variant }
end

role = ProjectRole.find_by!(name: "Member")
users.each_value do |user|
  next if Member.exists?(project:, principal: user)

  Member.create!(project:, principal: user, roles: [role])
end

task = project.enabled_types.find_by(name: "Task") || raise("Task is not enabled in the project")
status = Status.find_by(name: "In progress") || Status.default
work = {
  "pieter" => [
    ["Omgevingsvergunning Havenpark 12 beoordelen", 3, status],
    ["Advies welstand Kerkstraat 8 verwerken", 6, Status.default],
    ["Vooroverleg nieuwbouw De Wetering voorbereiden", 10, Status.default],
    ["Woo-verzoek bouwplannen Havenpark afronden", 14, status]
  ],
  "marieke" => [
    ["Teamplanning vergunningen januari maken", 7, Status.default],
    ["Werkinstructie Woo-verzoeken bijwerken", 12, status]
  ],
  "sanne" => [["Bezwaar Molenweg 3 inventariseren", 5, status]],
  "hanneke" => [["Kwartaalrapportage vergunningverlening opstellen", 20, Status.default]]
}
work.each do |login, items|
  assignee = users[login]
  next unless assignee

  items.each do |subject, days, state|
    next if WorkPackage.exists?(project:, subject:)

    result = WorkPackages::CreateService.new(user: admin).call(
      project:,
      type: task,
      subject:,
      assigned_to: assignee,
      status: state,
      priority: IssuePriority.default,
      start_date: Date.current,
      due_date: Date.current + days
    )
    raise result.errors.full_messages.join(", ") unless result.success?
  end
end

# The API key link.php creates the storage with; tokens.rb removes it again.
File.write("/tmp/apikey", Token::API.create!(user: admin, token_name: "snapshot").plain_value)

puts "OpenProject seeded: #{users.size} users, #{WorkPackage.where(project:).count} work packages."
