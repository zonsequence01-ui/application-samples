<?php
/**
 * Plugin Name: Yuguang Booking Notifications
 * Description: Booking form with email and LINE notifications. Demo work, fictional brand. Design: ZØN.
 * Version: 1.0.0
 * Requires at least: 6.3
 * Requires PHP: 7.4
 * Author: ZØN
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: yuguang-booking
 * Domain Path: /languages
 *
 * @package YuguangBooking
 */

defined( 'ABSPATH' ) || exit;

define( 'YGBK_FILE', __FILE__ );
define( 'YGBK_DIR', plugin_dir_path( __FILE__ ) );
define( 'YGBK_URL', plugin_dir_url( __FILE__ ) );
define( 'YGBK_VERSION', '1.0.0' );

require_once YGBK_DIR . 'includes/logic.php';
require_once YGBK_DIR . 'includes/plugin.php';
require_once YGBK_DIR . 'includes/admin.php';

add_filter( 'plugin_locale', 'ygbk_locale', 10, 2 );
add_action( 'init', 'ygbk_init' );

/**
 * Use the bundled Traditional Chinese translations unless another translation is available.
 */
function ygbk_locale( $locale, $domain ) {
	if ( 'yuguang-booking' === $domain && 'zh_TW' !== $locale ) {
		return 'zh_TW';
	}
	return $locale;
}

function ygbk_init() {
	load_plugin_textdomain( 'yuguang-booking', false, dirname( plugin_basename( YGBK_FILE ) ) . '/languages' ); // phpcs:ignore PluginCheck.CodeAnalysis.DiscouragedFunctions.load_plugin_textdomainFound -- Register the translations bundled with this plugin.
	wp_register_style( 'ygbk-front', YGBK_URL . 'assets/front.css', array(), YGBK_VERSION );
	wp_register_script(
		'ygbk-editor',
		YGBK_URL . 'assets/editor.js',
		array( 'wp-blocks', 'wp-element', 'wp-i18n', 'wp-block-editor', 'wp-server-side-render' ),
		YGBK_VERSION,
		true
	);
	wp_localize_script(
		'ygbk-editor',
		'ygbkEditor',
		array(
			'title'       => __( 'Salon booking form', 'yuguang-booking' ),
			'description' => __( 'Collect booking requests and notify the salon.', 'yuguang-booking' ),
		)
	);
	add_shortcode( 'yuguang_booking', array( 'YGBK_Plugin', 'render' ) );
	register_block_type(
		YGBK_DIR . 'blocks/booking',
		array( 'render_callback' => array( 'YGBK_Plugin', 'render' ) )
	);
}

register_activation_hook( __FILE__, array( 'YGBK_Plugin', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'YGBK_Plugin', 'deactivate' ) );
YGBK_Plugin::hooks();
YGBK_Admin::hooks();
