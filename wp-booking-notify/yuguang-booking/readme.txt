=== Yuguang Booking Notifications ===
Contributors: zonsequence01-ui
Requires at least: 6.3
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Add a booking form to WordPress and notify the business by email and LINE.

== Description ==

示範作品｜虛構品牌。Design: ZØN.

This demo is based on Yuguang, a fictional hair salon. Add the booking form with the [yuguang_booking] shortcode or the Salon booking form block. Administrators can filter bookings, change their status, and export them to CSV.

Email notifications use wp_mail with an HTML template. When LINE notifications are enabled, booking details are sent to the LINE Messaging API at https://api.line.me/v2/bot/message/push. Inform customers how their data will be used before enabling this service.

LINE terms: https://terms.line.me/line_terms
LINE privacy policy: https://terms.line.me/line_privacypolicy_tw

Deactivating the plugin keeps its data. Deleting the plugin removes its bookings and settings.

== Installation ==

1. Upload and activate the plugin in WordPress.
2. Open the booking settings and configure notifications.
3. Add the booking block or the [yuguang_booking] shortcode to a page.

== Changelog ==

= 1.0.0 =
* Initial release.
