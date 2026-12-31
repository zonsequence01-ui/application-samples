<?php
/**
 * Administration pages.
 *
 * @package YuguangBooking
 */

defined( 'ABSPATH' ) || exit;

final class YGBK_Admin {
	private static $pages = array();

	public static function hooks() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'register_settings' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'admin_post_ygbk_status', array( __CLASS__, 'update_status' ) );
		add_action( 'admin_post_ygbk_delete', array( __CLASS__, 'delete_booking' ) );
		add_action( 'admin_post_ygbk_export', array( __CLASS__, 'export' ) );
		add_action( 'admin_post_ygbk_resend', array( __CLASS__, 'resend' ) );
		add_action( 'admin_post_ygbk_test_line', array( __CLASS__, 'test_line' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( YGBK_FILE ), array( __CLASS__, 'action_links' ) );
	}

	public static function menu() {
		self::$pages[] = add_menu_page(
			__( 'Bookings', 'yuguang-booking' ),
			__( 'Bookings', 'yuguang-booking' ),
			'manage_options',
			'ygbk-bookings',
			array( __CLASS__, 'list_page' ),
			'dashicons-calendar-alt',
			26
		);
		add_submenu_page( 'ygbk-bookings', __( 'Bookings', 'yuguang-booking' ), __( 'Booking list', 'yuguang-booking' ), 'manage_options', 'ygbk-bookings', array( __CLASS__, 'list_page' ) );
		self::$pages[] = add_submenu_page( 'ygbk-bookings', __( 'Booking settings', 'yuguang-booking' ), __( 'Settings', 'yuguang-booking' ), 'manage_options', 'ygbk-settings', array( __CLASS__, 'settings_page' ) );
	}

	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'admin.php?page=ygbk-settings' ) ) . '">' . esc_html__( 'Settings', 'yuguang-booking' ) . '</a>' );
		return $links;
	}

	public static function assets( $hook ) {
		if ( in_array( $hook, self::$pages, true ) ) {
			wp_enqueue_style( 'ygbk-admin', YGBK_URL . 'assets/admin.css', array(), YGBK_VERSION );
		}
	}

	private static function authorize() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to manage bookings.', 'yuguang-booking' ), '', array( 'response' => 403 ) );
		}
	}

	private static function read( array $source, $key ) {
		return sanitize_text_field( YGBK_Plugin::request( $source, $key ) );
	}

	private static function filters( array $source = array(), $posted = false ) {
		if ( $posted ) {
			$data = $_POST; // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Admin actions verify the nonce before changing data.
		} else {
			// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only admin list filters.
			$data = $_GET;
		}
		unset( $source );
		$f = array(
			'status'  => self::read( $data, 'ygbk_status' ),
			'service' => self::read( $data, 'ygbk_service' ),
			'from'    => self::read( $data, 'ygbk_from' ),
			'to'      => self::read( $data, 'ygbk_to' ),
			'search'  => self::read( $data, 'ygbk_search' ),
		);
		if ( ! isset( YGBK_Plugin::statuses()[ $f['status'] ] ) ) {
			$f['status'] = '';
		}
		foreach ( array( 'from', 'to' ) as $k ) {
			if ( ! YGBK_Logic::valid_date( $f[ $k ] ) ) {
				$f[ $k ] = '';
			}
		}
		return $f;
	}

	private static function where( array $f ) {
		global $wpdb;
		$parts = array( '1=1' );
		$args  = array();
		if ( '' !== $f['status'] ) {
			$parts[] = 'status = %s';
			$args[]  = $f['status'];
		}
		if ( '' !== $f['service'] ) {
			$parts[] = 'service = %s';
			$args[]  = $f['service'];
		}
		if ( '' !== $f['from'] ) {
			$parts[] = 'booking_date >= %s';
			$args[]  = $f['from'];
		}
		if ( '' !== $f['to'] ) {
			$parts[] = 'booking_date <= %s';
			$args[]  = $f['to'];
		}
		if ( '' !== $f['search'] ) {
			$like    = '%' . $wpdb->esc_like( $f['search'] ) . '%';
			$parts[] = '(customer_name LIKE %s OR phone LIKE %s OR line_id LIKE %s)';
			$digits  = preg_replace( '/[\s-]/', '', $f['search'] );
			$phone   = preg_match( '/^[0-9]+$/D', $digits ) ? '%' . $wpdb->esc_like( $digits ) . '%' : $like;
			array_push( $args, $like, $phone, $like );
		}
		return array( implode( ' AND ', $parts ), $args );
	}

	private static function select_sql( $select, array $filter, $suffix = '', array $tail = array() ) {
		global $wpdb;
		$table = YGBK_Plugin::table();
		$args  = array_merge( array( $table ), $filter[1], $tail );
		return $wpdb->prepare( str_replace( array( '{table}', '{where}' ), array( '%i', $filter[0] ), $select . ' FROM {table} WHERE {where}' . $suffix ), $args ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared,WordPress.DB.PreparedSQLPlaceholders.UnfinishedPrepare -- Only fixed SQL fragments are used.
	}

	private static function header( $title, $detail = false ) {
		?>
		<div class="wrap ygbk-admin" lang="zh-Hant-TW">
			<div class="ygbk-admin-head">
				<h1><?php echo esc_html( $title ); ?></h1>
				<?php if ( ! $detail && 'ygbk-bookings' === YGBK_Plugin::query( 'page' ) ) : ?>
					<?php $f = self::filters(); ?>
					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<input type="hidden" name="action" value="ygbk_export">
						<?php wp_nonce_field( 'ygbk_export', 'ygbk_nonce' ); ?>
						<?php foreach ( $f as $key => $value ) : ?>
							<input type="hidden" name="ygbk_<?php echo esc_attr( $key ); ?>" value="<?php echo esc_attr( $value ); ?>">
						<?php endforeach; ?>
						<button class="button" type="submit"><?php esc_html_e( 'Export CSV', 'yuguang-booking' ); ?></button>
					</form>
				<?php endif; ?>
			</div>
		<?php
		$notice = YGBK_Plugin::query( 'ygbk_notice' );
		$map    = array(
			'updated'  => array( 'success', __( 'Booking status updated.', 'yuguang-booking' ) ),
			'deleted'  => array( 'success', __( 'Booking deleted.', 'yuguang-booking' ) ),
			'conflict' => array( 'error', __( 'Another booking uses this time slot. The status was not changed.', 'yuguang-booking' ) ),
			'resent'   => array( 'success', __( 'Notification sending was retried.', 'yuguang-booking' ) ),
			'line_ok'  => array( 'success', __( 'LINE test message sent.', 'yuguang-booking' ) ),
			'line_err' => array( 'error', __( 'LINE test message failed. Check the saved token and target ID.', 'yuguang-booking' ) ),
		);
		if ( isset( $map[ $notice ] ) ) {
			echo '<div class="notice notice-' . esc_attr( $map[ $notice ][0] ) . ' is-dismissible"><p>' . esc_html( $map[ $notice ][1] ) . '</p></div>';
		}
	}

	private static function footer() {
		echo '<p class="ygbk-admin-credit">' . esc_html__( 'Demo work｜Fictional brand. Design: ZØN', 'yuguang-booking' ) . '</p></div>';
	}

	public static function list_page() {
		self::authorize();
		$id = absint( YGBK_Plugin::query( 'ygbk_id' ) );
		if ( $id ) {
			self::detail( $id );
			return;
		}
		global $wpdb;
		$table = YGBK_Plugin::table();
		$f     = self::filters();
		$where = self::where( $f );
		$per   = 20;
		$page  = max( 1, absint( YGBK_Plugin::query( 'paged' ) ) );
		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.InterpolatedNotPrepared,WordPress.DB.PreparedSQL.NotPrepared,WordPress.DB.PreparedSQLPlaceholders.ReplacementsWrongNumber -- Fixed plugin table and previously prepared filter clause.
		$total = (int) $wpdb->get_var( self::select_sql( 'SELECT COUNT(*)', $where ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.NotPrepared,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Query is prepared by select_sql().
		$pages = max( 1, (int) ceil( $total / $per ) );
		$page  = min( $page, $pages );
		$rows  = $wpdb->get_results( self::select_sql( 'SELECT *', $where, ' ORDER BY created_at DESC, id DESC LIMIT %d OFFSET %d', array( $per, ( $page - 1 ) * $per ) ), ARRAY_A ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.NotPrepared,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Query is prepared by select_sql().
		$services = $wpdb->get_col( $wpdb->prepare( 'SELECT DISTINCT service FROM %i ORDER BY service', $table ) );
		// phpcs:enable
		$services = array_values( array_unique( array_merge( YGBK_Logic::lines( YGBK_Plugin::settings()['services'] ), $services ) ) );

		self::header( __( 'Bookings', 'yuguang-booking' ) );
		?>
		<form class="ygbk-filters" method="get" action="<?php echo esc_url( admin_url( 'admin.php' ) ); ?>">
			<input type="hidden" name="page" value="ygbk-bookings">
			<label class="ygbk-search"><span><?php esc_html_e( 'Search', 'yuguang-booking' ); ?></span><input type="search" name="ygbk_search" value="<?php echo esc_attr( $f['search'] ); ?>" placeholder="<?php esc_attr_e( 'Name, phone or LINE ID', 'yuguang-booking' ); ?>"></label>
			<label><span><?php esc_html_e( 'Status', 'yuguang-booking' ); ?></span>
				<select name="ygbk_status"><option value=""><?php esc_html_e( 'All statuses', 'yuguang-booking' ); ?></option>
				<?php foreach ( YGBK_Plugin::statuses() as $key => $label ) : ?>
					<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $f['status'], $key ); ?>><?php echo esc_html( $label ); ?></option>
				<?php endforeach; ?>
				</select>
			</label>
			<label><span><?php esc_html_e( 'Service', 'yuguang-booking' ); ?></span>
				<select name="ygbk_service"><option value=""><?php esc_html_e( 'All services', 'yuguang-booking' ); ?></option>
				<?php foreach ( $services as $service ) : ?>
					<option value="<?php echo esc_attr( $service ); ?>" <?php selected( $f['service'], $service ); ?>><?php echo esc_html( $service ); ?></option>
				<?php endforeach; ?>
				</select>
			</label>
			<label><span><?php esc_html_e( 'From', 'yuguang-booking' ); ?></span><input type="date" name="ygbk_from" value="<?php echo esc_attr( $f['from'] ); ?>"></label>
			<label><span><?php esc_html_e( 'To', 'yuguang-booking' ); ?></span><input type="date" name="ygbk_to" value="<?php echo esc_attr( $f['to'] ); ?>"></label>
			<div class="ygbk-filter-actions">
				<button type="submit" class="button button-primary"><?php esc_html_e( 'Filter', 'yuguang-booking' ); ?></button>
				<?php if ( array_filter( $f, 'strlen' ) ) : ?>
					<a href="<?php echo esc_url( admin_url( 'admin.php?page=ygbk-bookings' ) ); ?>"><?php esc_html_e( 'Clear filters', 'yuguang-booking' ); ?></a>
				<?php endif; ?>
			</div>
		</form>
		<div class="ygbk-table-wrap" tabindex="0" role="region" aria-label="<?php esc_attr_e( 'Booking list', 'yuguang-booking' ); ?>">
			<table class="widefat ygbk-table">
				<thead><tr>
					<th scope="col"><?php esc_html_e( 'Booking reference', 'yuguang-booking' ); ?></th>
					<th scope="col"><?php esc_html_e( 'Requested time', 'yuguang-booking' ); ?></th>
					<th scope="col"><?php esc_html_e( 'Customer name', 'yuguang-booking' ); ?></th>
					<th scope="col"><?php esc_html_e( 'Service', 'yuguang-booking' ); ?></th>
					<th scope="col"><?php esc_html_e( 'Notifications', 'yuguang-booking' ); ?></th>
					<th scope="col"><?php esc_html_e( 'Status', 'yuguang-booking' ); ?></th>
				</tr></thead>
				<tbody>
				<?php if ( ! $rows ) : ?>
					<tr><td colspan="6" class="ygbk-empty"><?php esc_html_e( 'No matching bookings.', 'yuguang-booking' ); ?></td></tr>
				<?php endif; ?>
				<?php foreach ( $rows as $b ) : ?>
					<tr>
						<td><a class="ygbk-ref" href="<?php echo esc_url( admin_url( 'admin.php?page=ygbk-bookings&ygbk_id=' . (int) $b['id'] ) ); ?>"><?php echo esc_html( YGBK_Plugin::code( $b['id'] ) ); ?></a></td>
						<td class="ygbk-nowrap"><?php echo esc_html( str_replace( '-', '/', $b['booking_date'] ) ); ?><span class="ygbk-sub"><?php echo esc_html( $b['time_slot'] ); ?></span></td>
						<td><?php echo esc_html( $b['customer_name'] ); ?><span class="ygbk-sub"><?php echo esc_html( YGBK_Logic::display_phone( $b['phone'] ) ); ?></span></td>
						<td><?php echo esc_html( $b['service'] ); ?></td>
						<td class="ygbk-nowrap">
							<?php echo esc_html( 'Email：' . YGBK_Plugin::notification_label( $b['email_status'] ) ); ?>
							<span class="ygbk-sub"><?php echo esc_html( 'LINE：' . YGBK_Plugin::notification_label( $b['line_status'] ) ); ?></span>
						</td>
						<td>
							<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" class="ygbk-status-form">
								<input type="hidden" name="action" value="ygbk_status">
								<input type="hidden" name="ygbk_id" value="<?php echo esc_attr( (string) $b['id'] ); ?>">
								<?php wp_nonce_field( 'ygbk_status_' . (int) $b['id'], 'ygbk_nonce' ); ?>
								<?php foreach ( $f as $key => $value ) : ?>
									<input type="hidden" name="ygbk_<?php echo esc_attr( $key ); ?>" value="<?php echo esc_attr( $value ); ?>">
								<?php endforeach; ?>
								<label class="screen-reader-text" for="ygbk-status-<?php echo esc_attr( (string) $b['id'] ); ?>"><?php echo esc_html( __( 'Status', 'yuguang-booking' ) . ' ' . YGBK_Plugin::code( $b['id'] ) ); ?></label>
								<?php self::status_select( $b, 'ygbk-status-' . (int) $b['id'] ); ?>
								<button class="button" type="submit"><?php esc_html_e( 'Update', 'yuguang-booking' ); ?></button>
							</form>
						</td>
					</tr>
				<?php endforeach; ?>
				</tbody>
			</table>
		</div>
		<div class="ygbk-pagination">
			<span>
			<?php
			/* translators: %d: number of bookings */
			echo esc_html( sprintf( __( '%d bookings', 'yuguang-booking' ), $total ) );
			?>
			</span>
			<?php
			if ( $pages > 1 ) {
				$args = array( 'page' => 'ygbk-bookings' );
				foreach ( $f as $key => $value ) {
					if ( '' !== $value ) {
						$args[ 'ygbk_' . $key ] = $value;
					}
				}
				echo wp_kses_post(
					paginate_links(
						array(
							'base'      => add_query_arg( 'paged', '%#%', add_query_arg( $args, admin_url( 'admin.php' ) ) ),
							'format'    => '',
							'current'   => $page,
							'total'     => $pages,
							'prev_text' => esc_html__( 'Previous', 'yuguang-booking' ),
							'next_text' => esc_html__( 'Next', 'yuguang-booking' ),
						)
					)
				);
			}
			?>
		</div>
		<?php
		self::footer();
	}

	private static function status_select( array $b, $id ) {
		?>
		<select id="<?php echo esc_attr( $id ); ?>" name="ygbk_new_status" class="ygbk-status ygbk-status-<?php echo esc_attr( $b['status'] ); ?>">
		<?php foreach ( YGBK_Plugin::statuses() as $key => $label ) : ?>
			<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $b['status'], $key ); ?>><?php echo esc_html( $label ); ?></option>
		<?php endforeach; ?>
		</select>
		<?php
	}

	private static function detail( $id ) {
		$b = YGBK_Plugin::get( $id );
		if ( ! $b ) {
			wp_die( esc_html__( 'Booking not found.', 'yuguang-booking' ), '', array( 'response' => 404 ) );
		}
		self::header( YGBK_Plugin::code( $id ), true );
		?>
		<p><a href="<?php echo esc_url( admin_url( 'admin.php?page=ygbk-bookings' ) ); ?>"><?php esc_html_e( 'Back to booking list', 'yuguang-booking' ); ?></a></p>
		<div class="ygbk-detail">
			<dl>
			<?php foreach ( YGBK_Plugin::rows( $b ) as $label => $value ) : ?>
				<dt><?php echo esc_html( $label ); ?></dt><dd><?php echo nl2br( esc_html( '' === (string) $value ? '—' : $value ) ); ?></dd>
			<?php endforeach; ?>
				<dt><?php esc_html_e( 'Notifications', 'yuguang-booking' ); ?></dt>
				<dd><?php echo esc_html( 'Email：' . YGBK_Plugin::notification_label( $b['email_status'] ) . '　LINE：' . YGBK_Plugin::notification_label( $b['line_status'] ) ); ?></dd>
				<dt><?php esc_html_e( 'Submitted at', 'yuguang-booking' ); ?></dt>
				<dd><?php echo esc_html( get_date_from_gmt( $b['created_at'], 'Y/m/d H:i' ) ); ?></dd>
			</dl>
			<div class="ygbk-detail-actions">
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" class="ygbk-status-form">
					<input type="hidden" name="action" value="ygbk_status">
					<input type="hidden" name="ygbk_id" value="<?php echo esc_attr( (string) $id ); ?>">
					<input type="hidden" name="ygbk_detail" value="1">
					<?php wp_nonce_field( 'ygbk_status_' . $id, 'ygbk_nonce' ); ?>
					<label for="ygbk-detail-status"><?php esc_html_e( 'Status', 'yuguang-booking' ); ?></label>
					<?php self::status_select( $b, 'ygbk-detail-status' ); ?>
					<button type="submit" class="button button-primary"><?php esc_html_e( 'Update status', 'yuguang-booking' ); ?></button>
				</form>
				<?php if ( 'failed' === $b['email_status'] || 'failed' === $b['line_status'] ) : ?>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="ygbk_resend">
					<input type="hidden" name="ygbk_id" value="<?php echo esc_attr( (string) $id ); ?>">
					<?php wp_nonce_field( 'ygbk_resend_' . $id, 'ygbk_nonce' ); ?>
					<button type="submit" class="button"><?php esc_html_e( 'Retry failed notifications', 'yuguang-booking' ); ?></button>
				</form>
				<?php endif; ?>
			</div>
			<details class="ygbk-delete">
				<summary><?php esc_html_e( 'Delete booking', 'yuguang-booking' ); ?></summary>
				<p><?php esc_html_e( 'Deleting this booking permanently removes the customer details.', 'yuguang-booking' ); ?></p>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="ygbk_delete">
					<input type="hidden" name="ygbk_id" value="<?php echo esc_attr( (string) $id ); ?>">
					<?php wp_nonce_field( 'ygbk_delete_' . $id, 'ygbk_nonce' ); ?>
					<button type="submit" class="button ygbk-danger"><?php esc_html_e( 'Delete permanently', 'yuguang-booking' ); ?></button>
				</form>
			</details>
		</div>
		<?php
		self::footer();
	}

	private static function verify_booking_action( $action ) {
		self::authorize();
		$id = absint( self::read( $_POST, 'ygbk_id' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Admin actions verify the nonce before changing data.
		check_admin_referer( 'ygbk_' . $action . '_' . $id, 'ygbk_nonce' );
		$b = YGBK_Plugin::get( $id );
		if ( ! $b ) {
			wp_die( esc_html__( 'Booking not found.', 'yuguang-booking' ), '', array( 'response' => 404 ) );
		}
		return $b;
	}

	public static function update_status() {
		$b      = self::verify_booking_action( 'status' );
		$status = self::read( $_POST, 'ygbk_new_status' ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Admin actions verify the nonce before changing data.
		if ( ! isset( YGBK_Plugin::statuses()[ $status ] ) ) {
			wp_die( esc_html__( 'Invalid input.', 'yuguang-booking' ), '', array( 'response' => 400 ) );
		}
		global $wpdb;
		$table  = YGBK_Plugin::table();
		$id     = (int) $b['id'];
		$notice = 'updated';
		$sup    = $wpdb->suppress_errors( true );
		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Plugin table and prepared values.
		if ( 'cancelled' === $status ) {
			$ok = $wpdb->query( $wpdb->prepare( "UPDATE %i SET status = %s, active_slot = NULL WHERE id = %d", $table, $status, $id ) );
		} else {
			$slot = $b['booking_date'] . ' ' . $b['time_slot'];
			$taken = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM %i WHERE active_slot = %s AND id <> %d", $table, $slot, $id ) );
			if ( $taken ) {
				$ok = false;
			} else {
				$ok = $wpdb->query( $wpdb->prepare( "UPDATE %i SET status = %s, active_slot = %s WHERE id = %d", $table, $status, $slot, $id ) );
			}
		}
		// phpcs:enable
		$wpdb->suppress_errors( $sup );
		if ( false === $ok ) {
			$notice = 'conflict';
		}
		$args = array(
			'page'        => 'ygbk-bookings',
			'ygbk_notice' => $notice,
		);
		if ( '1' === self::read( $_POST, 'ygbk_detail' ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Admin actions verify the nonce before changing data.
			$args['ygbk_id'] = $id;
		} else {
			foreach ( self::filters( array(), true ) as $key => $value ) {
				if ( '' !== $value ) {
					$args[ 'ygbk_' . $key ] = $value;
				}
			}
		}
		wp_safe_redirect( add_query_arg( $args, admin_url( 'admin.php' ) ) );
		exit;
	}

	public static function delete_booking() {
		$b = self::verify_booking_action( 'delete' );
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Delete the specified booking.
		$wpdb->delete( YGBK_Plugin::table(), array( 'id' => (int) $b['id'] ), array( '%d' ) );
		wp_safe_redirect( admin_url( 'admin.php?page=ygbk-bookings&ygbk_notice=deleted' ) );
		exit;
	}

	public static function resend() {
		$b = self::verify_booking_action( 'resend' );
		YGBK_Plugin::notify( (int) $b['id'], true );
		wp_safe_redirect( admin_url( 'admin.php?page=ygbk-bookings&ygbk_id=' . (int) $b['id'] . '&ygbk_notice=resent' ) );
		exit;
	}

	public static function export() {
		self::authorize();
		check_admin_referer( 'ygbk_export', 'ygbk_nonce' );
		global $wpdb;
		$table = YGBK_Plugin::table();
		$where = self::where( self::filters( array(), true ) );
		nocache_headers();
		header( 'Content-Type: text/csv; charset=UTF-8' );
		header( 'Content-Disposition: attachment; filename="bookings-' . gmdate( 'Ymd-His' ) . '.csv"' );
		echo "\xEF\xBB\xBF";
		$write = static function ( array $row ) {
			$escaped = array();
			foreach ( $row as $cell ) {
				$escaped[] = '"' . str_replace( '"', '""', YGBK_Logic::csv_cell( $cell ) ) . '"';
			}
			// CSV is downloaded as a file, not rendered as HTML. Each field is quoted.
			echo implode( ',', $escaped ) . "\r\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Quoted CSV download with formula protection.

		};
		$write(
			array(
				__( 'Booking reference', 'yuguang-booking' ),
				__( 'Service', 'yuguang-booking' ),
				__( 'Date', 'yuguang-booking' ),
				__( 'Time slot', 'yuguang-booking' ),
				__( 'Customer name', 'yuguang-booking' ),
				__( 'Phone', 'yuguang-booking' ),
				'LINE ID',
				__( 'Note', 'yuguang-booking' ),
				__( 'Status', 'yuguang-booking' ),
				__( 'Email notification', 'yuguang-booking' ),
				__( 'LINE notification', 'yuguang-booking' ),
				__( 'Submitted at', 'yuguang-booking' ),
			)
		);
		$offset = 0;
		do {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.InterpolatedNotPrepared,WordPress.DB.PreparedSQLPlaceholders.ReplacementsWrongNumber -- Fixed plugin table and prepared filters.
			$rows = $wpdb->get_results( self::select_sql( 'SELECT *', $where, ' ORDER BY id DESC LIMIT 200 OFFSET %d', array( $offset ) ), ARRAY_A ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.NotPrepared,PluginCheck.Security.DirectDB.UnescapedDBParameter -- Query is prepared by select_sql().
			foreach ( $rows as $b ) {
				$statuses = YGBK_Plugin::statuses();
				$write(
					array(
						YGBK_Plugin::code( $b['id'] ),
						$b['service'],
						$b['booking_date'],
						$b['time_slot'],
						$b['customer_name'],
						$b['phone'],
						$b['line_id'],
						$b['note'],
						isset( $statuses[ $b['status'] ] ) ? $statuses[ $b['status'] ] : $b['status'],
						YGBK_Plugin::notification_label( $b['email_status'] ),
						YGBK_Plugin::notification_label( $b['line_status'] ),
						get_date_from_gmt( $b['created_at'], 'Y/m/d H:i' ),
					)
				);
			}
			$offset += 200;
		} while ( 200 === count( $rows ) );
		exit;
	}

	private static function fields() {
		return array(
			'brand'         => array( 'salon', __( 'Salon name', 'yuguang-booking' ), 'text', '' ),
			'services'      => array( 'salon', __( 'Services', 'yuguang-booking' ), 'textarea', __( 'Enter one service per line.', 'yuguang-booking' ) ),
			'slots'         => array( 'salon', __( 'Available time slots', 'yuguang-booking' ), 'textarea', __( 'Use 24-hour times, one per line, for example 10:30. Each time slot accepts one booking.', 'yuguang-booking' ) ),
			'weekdays'      => array( 'salon', __( 'Opening days', 'yuguang-booking' ), 'weekdays', '' ),
			'days_ahead'    => array( 'salon', __( 'Advance booking days', 'yuguang-booking' ), 'number', __( 'Customers can book from today up to this number of days ahead.', 'yuguang-booking' ) ),
			'rate_limit'    => array( 'salon', __( 'Hourly submission limit', 'yuguang-booking' ), 'number', __( 'Maximum submissions per hour from the same network address.', 'yuguang-booking' ) ),
			'customer_note' => array( 'salon', __( 'Confirmation message', 'yuguang-booking' ), 'textarea', '' ),
			'email_enabled' => array( 'email', __( 'Email notification', 'yuguang-booking' ), 'checkbox', __( 'Send an email when a new booking arrives', 'yuguang-booking' ) ),
			'email_to'      => array( 'email', __( 'Recipient email', 'yuguang-booking' ), 'email', '' ),
			'line_enabled'  => array( 'line', __( 'LINE notification', 'yuguang-booking' ), 'checkbox', __( 'Send a LINE message when a new booking arrives', 'yuguang-booking' ) ),
			'line_token'    => array( 'line', __( 'Channel access token', 'yuguang-booking' ), 'password', __( 'Leave blank to keep the previously saved token.', 'yuguang-booking' ) ),
			'line_target'   => array( 'line', __( 'Target ID', 'yuguang-booking' ), 'line_target', __( 'Enter the LINE user ID, group ID or room ID that should receive notifications. The recipient must add the official account as a friend or include it in the group.', 'yuguang-booking' ) ),
		);
	}

	public static function register_settings() {
		register_setting(
			'ygbk_settings_group',
			'ygbk_settings',
			array(
				'type'              => 'array',
				'sanitize_callback' => array( __CLASS__, 'sanitize_settings' ),
				'default'           => array(),
				'show_in_rest'      => false,
			)
		);
		add_settings_section( 'ygbk_salon', __( 'Salon and availability', 'yuguang-booking' ), '__return_false', 'ygbk-settings' );
		add_settings_section( 'ygbk_email', __( 'Email notification', 'yuguang-booking' ), '__return_false', 'ygbk-settings' );
		add_settings_section(
			'ygbk_line',
			__( 'LINE notification', 'yuguang-booking' ),
			static function () {
				echo '<p>' . esc_html__( 'Notifications are sent by the LINE Messaging API. LINE Notify was discontinued on March 31, 2025 and is not used.', 'yuguang-booking' ) . '</p>';
			},
			'ygbk-settings'
		);
		foreach ( self::fields() as $key => $field ) {
			add_settings_field(
				'ygbk_' . $key,
				$field[1],
				array( __CLASS__, 'setting_field' ),
				'ygbk-settings',
				'ygbk_' . $field[0],
				array(
					'key'       => $key,
					'label_for' => in_array( $field[2], array( 'weekdays', 'checkbox' ), true ) ? '' : 'ygbk-setting-' . $key,
				)
			);
		}
	}

	public static function setting_field( $args ) {
		$key   = $args['key'];
		$fields = self::fields();
		$field = $fields[ $key ];
		$type  = $field[2];
		$s     = YGBK_Plugin::settings();
		$value = $s[ $key ];
		$name  = 'ygbk_settings[' . $key . ']';
		$id    = 'ygbk-setting-' . $key;
		$desc  = $id . '-description';
		if ( 'textarea' === $type ) {
			$rows = 'slots' === $key ? 5 : 3;
			echo '<textarea class="large-text" rows="' . esc_attr( (string) $rows ) . '" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" aria-describedby="' . esc_attr( $desc ) . '">' . esc_textarea( $value ) . '</textarea>';
		} elseif ( 'checkbox' === $type ) {
			echo '<label><input type="checkbox" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="1" ' . checked( 1, (int) $value, false ) . '> ' . esc_html( $field[3] ) . '</label>';
			return;
		} elseif ( 'weekdays' === $type ) {
			$days = array(
				1 => __( 'Monday', 'yuguang-booking' ),
				2 => __( 'Tuesday', 'yuguang-booking' ),
				3 => __( 'Wednesday', 'yuguang-booking' ),
				4 => __( 'Thursday', 'yuguang-booking' ),
				5 => __( 'Friday', 'yuguang-booking' ),
				6 => __( 'Saturday', 'yuguang-booking' ),
				7 => __( 'Sunday', 'yuguang-booking' ),
			);
			echo '<div class="ygbk-days">';
			foreach ( $days as $n => $label ) {
				echo '<label><input type="checkbox" name="ygbk_settings[weekdays][]" value="' . esc_attr( (string) $n ) . '" ' . checked( in_array( $n, array_map( 'intval', (array) $value ), true ), true, false ) . '> ' . esc_html( $label ) . '</label>';
			}
			echo '</div>';
		} elseif ( 'password' === $type ) {
			$placeholder = '' !== $value ? __( 'Saved', 'yuguang-booking' ) : '';
			echo '<input type="password" class="regular-text" autocomplete="new-password" id="' . esc_attr( $id ) . '" name="' . esc_attr( $name ) . '" value="" placeholder="' . esc_attr( $placeholder ) . '" aria-describedby="' . esc_attr( $desc ) . '">';
			if ( '' !== $value ) {
				echo '<label class="ygbk-clear-token"><input type="checkbox" name="ygbk_settings[clear_line_token]" value="1"> ' . esc_html__( 'Remove saved token', 'yuguang-booking' ) . '</label>';
			}
		} else {
			$range = '';
			if ( 'number' === $type ) {
				$range = ' min="1" max="' . ( 'days_ahead' === $key ? '180' : '100' ) . '" required';
			}
			printf(
				'<input type="%1$s" class="%2$s" id="%3$s" name="%4$s" value="%5$s" aria-describedby="%6$s">',
				esc_attr( $type ),
				esc_attr( 'number' === $type ? 'small-text' : 'regular-text' ),
				esc_attr( $id ),
				esc_attr( $name ),
				esc_attr( (string) $value ),
				esc_attr( $desc )
			);
			unset( $range );
		}
		if ( $field[3] ) {
			echo '<p class="description" id="' . esc_attr( $desc ) . '">' . esc_html( $field[3] ) . '</p>';
		}
	}

	public static function sanitize_settings( $input ) {
		self::authorize();
		$old = YGBK_Plugin::settings();
		if ( ! is_array( $input ) ) {
			return $old;
		}
		$get = static function ( $key ) use ( $input ) {
			return isset( $input[ $key ] ) && is_string( $input[ $key ] ) ? $input[ $key ] : '';
		};
		$new           = $old;
		$errors        = array();
		$new['brand']  = YGBK_Logic::cut( sanitize_text_field( YGBK_Logic::clean( $get( 'brand' ) ) ), 60 );
		if ( '' === $new['brand'] ) {
			$errors[] = __( 'Please enter the salon name.', 'yuguang-booking' );
		}
		$services = YGBK_Logic::lines( sanitize_textarea_field( $get( 'services' ) ) );
		if ( ! $services ) {
			$errors[] = __( 'Please enter at least one service.', 'yuguang-booking' );
		}
		$new['services'] = implode( "\n", $services );

		$raw_slots = YGBK_Logic::lines( sanitize_textarea_field( $get( 'slots' ) ) );
		$slots     = YGBK_Logic::slots( implode( "\n", $raw_slots ) );
		if ( ! $slots || count( $slots ) !== count( $raw_slots ) ) {
			$errors[] = __( 'Please enter valid time slots in 24-hour format.', 'yuguang-booking' );
		}
		$new['slots'] = implode( "\n", $slots );

		$days = array();
		if ( isset( $input['weekdays'] ) && is_array( $input['weekdays'] ) ) {
			foreach ( $input['weekdays'] as $day ) {
				if ( is_scalar( $day ) && in_array( (int) $day, array( 1, 2, 3, 4, 5, 6, 7 ), true ) ) {
					$days[] = (int) $day;
				}
			}
		}
		$new['weekdays'] = array_values( array_unique( $days ) );
		if ( ! $new['weekdays'] ) {
			$errors[] = __( 'Please select at least one opening day.', 'yuguang-booking' );
		}
		foreach ( array( 'days_ahead' => 180, 'rate_limit' => 100 ) as $key => $max ) {
			$n = $get( $key );
			if ( ! ctype_digit( $n ) || (int) $n < 1 || (int) $n > $max ) {
				/* translators: 1: setting name, 2: maximum number */
				$errors[] = sprintf( __( '%1$s must be between 1 and %2$d.', 'yuguang-booking' ), self::fields()[ $key ][1], $max );
			} else {
				$new[ $key ] = (int) $n;
			}
		}
		$new['customer_note'] = YGBK_Logic::cut( sanitize_textarea_field( YGBK_Logic::clean( $get( 'customer_note' ), true ) ), 500 );
		$new['email_enabled'] = '1' === $get( 'email_enabled' ) ? 1 : 0;
		$email                = trim( $get( 'email_to' ) );
		if ( ( '' !== $email && ! is_email( $email ) ) || ( $new['email_enabled'] && '' === $email ) ) {
			$errors[] = __( 'Please enter a valid recipient email.', 'yuguang-booking' );
		}
		$new['email_to']     = sanitize_email( $email );
		$new['line_enabled'] = '1' === $get( 'line_enabled' ) ? 1 : 0;
		$token               = trim( $get( 'line_token' ) );
		if ( '1' === $get( 'clear_line_token' ) ) {
			$new['line_token'] = '';
		} elseif ( '' !== $token ) {
			if ( ! preg_match( '/^[A-Za-z0-9._+\/=-]{10,1000}$/D', $token ) ) {
				$errors[] = __( 'The channel access token contains invalid characters.', 'yuguang-booking' );
			} else {
				$new['line_token'] = $token;
			}
		}
		$target = sanitize_text_field( $get( 'line_target' ) );
		if ( '' !== $target && ! YGBK_Logic::valid_line_target( $target ) ) {
			$errors[] = __( 'The target ID must be a valid LINE user, group or room ID.', 'yuguang-booking' );
		}
		$new['line_target'] = $target;
		if ( $new['line_enabled'] && ( '' === $new['line_token'] || '' === $new['line_target'] ) ) {
			$errors[] = __( 'Please save the LINE channel access token and target ID first.', 'yuguang-booking' );
		}
		if ( $errors ) {
			foreach ( array_unique( $errors ) as $error ) {
				add_settings_error( 'ygbk_settings', 'ygbk_invalid', $error, 'error' );
			}
			return $old;
		}
		return $new;
	}

	public static function settings_page() {
		self::authorize();
		self::header( __( 'Booking settings', 'yuguang-booking' ), true );
		settings_errors( 'ygbk_settings' );
		?>
		<div class="ygbk-settings">
			<form method="post" action="options.php">
				<?php
				settings_fields( 'ygbk_settings_group' );
				do_settings_sections( 'ygbk-settings' );
				submit_button( __( 'Save settings', 'yuguang-booking' ) );
				?>
			</form>
			<div class="ygbk-settings-extra">
				<h2><?php esc_html_e( 'Add the form to a page', 'yuguang-booking' ); ?></h2>
				<p><?php esc_html_e( 'Insert the Salon booking form block, or add this shortcode to a page:', 'yuguang-booking' ); ?></p>
				<p><code>[yuguang_booking]</code></p>
				<h2><?php esc_html_e( 'Test LINE notification', 'yuguang-booking' ); ?></h2>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="ygbk_test_line">
					<?php wp_nonce_field( 'ygbk_test_line', 'ygbk_nonce' ); ?>
					<button type="submit" class="button"><?php esc_html_e( 'Send test message', 'yuguang-booking' ); ?></button>
				</form>
				<p class="description"><?php esc_html_e( 'Save your settings before sending a test message.', 'yuguang-booking' ); ?></p>
			</div>
		</div>
		<?php
		self::footer();
	}

	public static function test_line() {
		self::authorize();
		check_admin_referer( 'ygbk_test_line', 'ygbk_nonce' );
		$s      = YGBK_Plugin::settings();
		$result = YGBK_Plugin::send_line( $s, __( 'LINE notification test', 'yuguang-booking' ), array( __( 'Salon name', 'yuguang-booking' ) => $s['brand'] ) );
		wp_safe_redirect( admin_url( 'admin.php?page=ygbk-settings&ygbk_notice=' . ( is_wp_error( $result ) ? 'line_err' : 'line_ok' ) ) );
		exit;
	}
}
