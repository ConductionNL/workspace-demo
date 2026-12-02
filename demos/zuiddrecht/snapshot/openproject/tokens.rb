# SPDX-FileCopyrightText: 2026 Conduction B.V.
# SPDX-License-Identifier: EUPL-1.2
#
# Connects every demo user to Nextcloud ahead of time: an OAuth token of the
# Nextcloud storage's application per user, as the integration would get it
# when the user clicks Connect. Prints them as JSON for Nextcloud to store.
# Runs with `rails runner tokens.rb login...`.

require "json"

storage = Storages::NextcloudStorage.first || raise("No Nextcloud storage")
application = storage.oauth_application || raise("The storage has no OAuth application")

project = Project.find_by!(identifier: "zuiddrecht")
Storages::ProjectStorage.find_or_create_by!(project:, storage:) do |link|
  link.creator = User.find_by!(login: "admin")
  link.project_folder_mode = "inactive"
end

tokens = ARGV.to_h do |login|
  user = User.find_by!(login:)
  Doorkeeper::AccessToken.where(application:, resource_owner_id: user.id).delete_all
  token = Doorkeeper::AccessToken.create!(
    application:,
    resource_owner_id: user.id,
    scopes: "api_v3",
    expires_in: nil,
    use_refresh_token: true
  )
  [login, {
    token: token.plaintext_token,
    refresh_token: token.plaintext_refresh_token,
    user_id: user.id,
    user_name: user.name
  }]
end

Token::API.where(user: User.find_by!(login: "admin")).delete_all

puts JSON.generate(tokens)
