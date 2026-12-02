# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Gives OpenProject the demo users of the Keycloak realm, with the same login
# and password, and makes them members of the demo project. OpenProject's
# Community edition has no single sign-on, so this keeps one set of accounts.
# Runs with `rails runner users.rb realm.json password`.

require "json"

realm = JSON.parse(File.read(ARGV.fetch(0)))
password = ARGV.fetch(1)
admin = User.find_by!(login: "admin")

project = Project.find_by(identifier: "frankendesk") || Project.create!(
  name: "La Frankendesk",
  identifier: "frankendesk",
  workspace_type: "project",
  public: true,
  description: "Work of the digital policy unit."
)
project.enabled_module_names = %w[work_package_tracking gantt calendar_view]
project.save!
Type.where(name: %w[Task Milestone]).find_each do |type|
  ProjectType.find_or_create_by!(project:, type:) { |link| link.variant = type.default_variant }
end
role = ProjectRole.find_by!(name: "Member")

realm.fetch("users").each do |person|
  user = User.find_by(login: person.fetch("username")) || User.new(login: person.fetch("username"))
  user.firstname = person.fetch("firstName")
  user.lastname = person.fetch("lastName").presence || person.fetch("firstName")
  user.mail = person.fetch("email")
  user.language = "en"
  user.status = :active
  user.force_password_change = false
  user.password = password
  user.password_confirmation = password
  user.save!
  Member.create!(project:, principal: user, roles: [role]) unless Member.exists?(project:, principal: user)
end

[
  ["Draft the position paper on open standards", "Task"],
  ["Run the interoperability survey 2026", "Task"],
  ["Roadmap 2027 agreed", "Milestone"]
].each do |subject, type_name|
  next if WorkPackage.exists?(project:, subject:)

  WorkPackages::CreateService.new(user: admin).call(
    project:, subject:, type: Type.find_by!(name: type_name)
  ).on_failure { |result| raise result.errors.full_messages.join(", ") }
end
puts "OpenProject: #{realm.fetch('users').size} demo users in project #{project.identifier}"
