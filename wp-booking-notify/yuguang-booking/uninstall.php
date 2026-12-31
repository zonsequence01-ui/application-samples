<?php
/**
 * Remove plugin data when the plugin is deleted.
 *
 * @package YuguangBooking
 */
defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

function ygbk_uninstall_site() {
	global $wpdb;
	$table = $wpdb->prefix . 'ygbk_bookings';
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.DirectDatabaseQuery.SchemaChange,WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Remove this plugin's table.
	$wpdb->query( $wpdb->prepare( 'DROP TABLE IF EXISTS %i', $table ) );
	delete_option( 'ygbk_settings' );
	delete_option( 'ygbk_submit_lock' );
	wp_clear_scheduled_hook( 'ygbk_daily_cleanup' );

	$a = $wpdb->esc_like( '_transient_ygbk_' ) . '%';
	$b = $wpdb->esc_like( '_transient_timeout_ygbk_' ) . '%';
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching
	$names = $wpdb->get_col( $wpdb->prepare( "SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s", $a, $b ) );
	foreach ( $names as $name ) {
		delete_option( $name );
	}
}

if ( is_multisite() ) {
	$ygbk_offset = 0;
	do {
		$ygbk_sites = get_sites(
			array(
				'fields' => 'ids',
				'number' => 100,
				'offset' => $ygbk_offset,
			)
		);
		foreach ( $ygbk_sites as $ygbk_site_id ) {
			switch_to_blog( (int) $ygbk_site_id );
			ygbk_uninstall_site();
			restore_current_blog();
		}
		$ygbk_offset += 100;
	} while ( 100 === count( $ygbk_sites ) );
} else {
	ygbk_uninstall_site();
}
