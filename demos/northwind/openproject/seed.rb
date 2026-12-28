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
admin.save!
puts "admin: password set"

# No welcome tour or onboarding modal on the first visit of the demo.
Setting.welcome_on_homescreen = false if Setting.respond_to?(:welcome_on_homescreen=)
