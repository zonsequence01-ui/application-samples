<?php
/**
 * Storage, public form and notifications.
 *
 * @package YuguangBooking
 */

defined( 'ABSPATH' ) || exit;

final class YGBK_Plugin {
	public static function hooks() {
		add_action( 'admin_post_nopriv_ygbk_submit', array( __CLASS__, 'submit' ) );
		add_action( 'admin_post_ygbk_submit', array( __CLASS__, 'submit' ) );
		add_action( 'ygbk_daily_cleanup', array( __CLASS__, 'daily_cleanup' ) );
	}

	public static function table() {
		global $wpdb;
		return $wpdb->prefix . 'ygbk_bookings';
	}

	public static function defaults() {
		return array(
			'brand'         => '嶼光髮廊',
			'services'      => "剪髮\n洗剪與造型\n染髮\n燙髮\n頭皮護理",
			'slots'         => "10:30\n11:30\n13:30\n14:30\n15:30\n16:30\n17:30\n18:30",
			'weekdays'      => array( 2, 3, 4, 5, 6, 7 ),
			'days_ahead'    => 30,
			'rate_limit'    => 5,
			'email_enabled' => 1,
			'email_to'      => get_option( 'admin_email' ),
			'line_enabled'  => 0,
			'line_token'    => '',
			'line_target'   => '',
			'customer_note' => '店內人員會以電話或 LINE 與您確認預約，請留意接聽來電。',
		);
	}

	public static function settings() {
		$saved = get_option( 'ygbk_settings', array() );
		return wp_parse_args( is_array( $saved ) ? $saved : array(), self::defaults() );
	}

	public static function activate() {
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$table   = self::table();
		$charset = $wpdb->get_charset_collate();
		$sql     = "CREATE TABLE {$table} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			service varchar(100) NOT NULL DEFAULT '',
			booking_date date NOT NULL,
			time_slot varchar(5) NOT NULL DEFAULT '',
			customer_name varchar(100) NOT NULL DEFAULT '',
			phone varchar(20) NOT NULL DEFAULT '',
			line_id varchar(100) NOT NULL DEFAULT '',
			note text NOT NULL,
			status varchar(20) NOT NULL DEFAULT 'pending',
			active_slot varchar(20) DEFAULT NULL,
			email_status varchar(20) NOT NULL DEFAULT 'off',
			line_status varchar(20) NOT NULL DEFAULT 'off',
			receipt varchar(64) NOT NULL DEFAULT '',
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY active_slot (active_slot),
			KEY status (status),
			KEY booking_date (booking_date)
		) {$charset};";
		dbDelta( $sql );
		if ( false === get_option( 'ygbk_settings' ) ) {
			add_option( 'ygbk_settings', self::defaults(), '', false );
		}
		if ( ! wp_next_scheduled( 'ygbk_daily_cleanup' ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'ygbk_daily_cleanup' );
		}
	}

	public static function deactivate() {
		wp_clear_scheduled_hook( 'ygbk_daily_cleanup' );
	}

	public static function daily_cleanup() {
		global $wpdb;
		// Remove expired transient records belonging to this plugin.
		$like = $wpdb->esc_like( '_transient_timeout_ygbk_' ) . '%';
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching
		$expired = $wpdb->get_col( $wpdb->prepare( "SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s AND CAST(option_value AS SIGNED) < %d", $like, time() ) );
		foreach ( $expired as $name ) {
			delete_transient( substr( $name, strlen( '_transient_timeout_' ) ) );
		}
	}

	public static function statuses() {
		return array(
			'pending'   => __( 'Pending', 'yuguang-booking' ),
			'confirmed' => __( 'Confirmed', 'yuguang-booking' ),
			'completed' => __( 'Completed', 'yuguang-booking' ),
			'cancelled' => __( 'Cancelled', 'yuguang-booking' ),
		);
	}

	public static function notification_label( $status ) {
		$labels = array(
			'sent'   => __( 'Sent', 'yuguang-booking' ),
			'failed' => __( 'Failed', 'yuguang-booking' ),
			'off'    => __( 'Not enabled', 'yuguang-booking' ),
		);
		return isset( $labels[ $status ] ) ? $labels[ $status ] : $labels['off'];
	}

	public static function code( $id ) {
		return 'YG-' . str_pad( (string) $id, 4, '0', STR_PAD_LEFT );
	}

	public static function now() {
		return new DateTimeImmutable( 'now', wp_timezone() );
	}

	public static function request( $source, $key ) {
		// Callers verify nonces before using submitted data; public receipt tokens are read-only.
		if ( ! isset( $source[ $key ] ) || ! is_string( $source[ $key ] ) ) {
			return '';
		}
		return wp_unslash( $source[ $key ] );
	}

	public static function query( $key ) {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only display parameters.
		return sanitize_text_field( self::request( $_GET, $key ) );
	}

	public static function get( $id ) {
		global $wpdb;
		$table = self::table();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Plugin table name.
		return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM %i WHERE id = %d", $table, (int) $id ), ARRAY_A );
	}

	public static function error_messages( array $errors, array $settings ) {
		$map = array(
			'invalid' => __( 'Invalid input.', 'yuguang-booking' ),
			'service' => __( 'Please choose a service.', 'yuguang-booking' ),
			/* translators: %d: number of days */
			'date'    => sprintf( __( 'Please choose a date within the next %d days.', 'yuguang-booking' ), (int) $settings['days_ahead'] ),
			'closed'  => __( 'The salon is closed on this day. Please choose another date.', 'yuguang-booking' ),
			'time'    => __( 'Please choose an available time slot.', 'yuguang-booking' ),
			'past'    => __( 'This time has passed. Please choose a later time.', 'yuguang-booking' ),
			'name'    => __( 'Please enter a name of up to 40 characters.', 'yuguang-booking' ),
			'phone'   => __( 'Please enter a valid Taiwanese mobile or landline number.', 'yuguang-booking' ),
			'line'    => __( 'Please enter a LINE ID without spaces, up to 40 characters.', 'yuguang-booking' ),
			'note'    => __( 'The note cannot exceed 500 characters.', 'yuguang-booking' ),
			'consent' => __( 'Please agree to the use of your details for this booking.', 'yuguang-booking' ),
			'taken'   => __( 'This time slot has just been taken. Please choose another time.', 'yuguang-booking' ),
		);
		$out = array();
		foreach ( $errors as $field => $code ) {
			$out[ $field ] = isset( $map[ $code ] ) ? $map[ $code ] : $map['invalid'];
		}
		return $out;
	}

	private static function lock() {
		if ( add_option( 'ygbk_submit_lock', time(), '', false ) ) {
			return true;
		}
		$since = (int) get_option( 'ygbk_submit_lock', 0 );
		if ( $since && time() - $since > 120 ) {
			delete_option( 'ygbk_submit_lock' );
		}
		for ( $i = 0; $i < 10; $i++ ) {
			usleep( 100000 );
			wp_cache_delete( 'ygbk_submit_lock', 'options' );
			wp_cache_delete( 'notoptions', 'options' );
			if ( add_option( 'ygbk_submit_lock', time(), '', false ) ) {
				return true;
			}
		}
		return false;
	}

	private static function fallback_return() {
		$id = isset( $_POST['ygbk_page'] ) && is_string( $_POST['ygbk_page'] ) ? absint( sanitize_text_field( wp_unslash( $_POST['ygbk_page'] ) ) ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Only selects a local return page.
		if ( $id > 0 && 'publish' === get_post_status( $id ) ) {
			$url = get_permalink( $id );
			if ( $url ) {
				return $url;
			}
		}
		return home_url( '/' );
	}

	private static function redirect_back( $key, $value ) {
		$url = remove_query_arg( array( 'ygbk_receipt', 'ygbk_error' ), self::fallback_return() );
		wp_safe_redirect( add_query_arg( $key, rawurlencode( $value ), $url ) . '#ygbk-booking' );
		exit;
	}

	private static function fail( array $data, array $errors, $general = '' ) {
		$token = bin2hex( random_bytes( 20 ) );
		set_transient(
			'ygbk_err_' . $token,
			array(
				'data'    => $data,
				'errors'  => $errors,
				'general' => $general,
			),
			10 * MINUTE_IN_SECONDS
		);
		self::redirect_back( 'ygbk_error', $token );
	}

	public static function submit() {
		if ( ! isset( $_SERVER['REQUEST_METHOD'] ) || 'POST' !== sanitize_text_field( wp_unslash( $_SERVER['REQUEST_METHOD'] ) ) ) {
			wp_die( esc_html__( 'Unsupported request method.', 'yuguang-booking' ), '', array( 'response' => 405 ) );
		}
		$nonce = sanitize_text_field( self::request( $_POST, 'ygbk_nonce' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- This value is the nonce being verified.
		if ( ! wp_verify_nonce( $nonce, 'ygbk_submit' ) ) {
			self::fail( array(), array(), __( 'The form has expired. Please try again.', 'yuguang-booking' ) );
		}
		if ( isset( $_POST['ygbk_website'] ) && '' !== $_POST['ygbk_website'] ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Only checked for emptiness after nonce verification.
			wp_die( esc_html__( 'Unable to submit this form.', 'yuguang-booking' ), '', array( 'response' => 400 ) );
		}

		$settings = self::settings();
		$input    = array();
		foreach ( array( 'service', 'date', 'time', 'name', 'phone', 'line', 'note', 'consent' ) as $key ) {
			if ( isset( $_POST[ 'ygbk_' . $key ] ) ) {
				$raw = wp_unslash( $_POST[ 'ygbk_' . $key ] ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Sanitized immediately below.
				if ( ! is_string( $raw ) ) {
					$input[ $key ] = array();
				} elseif ( 'note' === $key ) {
					$input[ $key ] = sanitize_textarea_field( YGBK_Logic::clean( $raw, true ) );
				} else {
					$input[ $key ] = sanitize_text_field( YGBK_Logic::clean( $raw ) );
				}
			}
		}

		if ( ! self::lock() ) {
			self::fail( array(), array(), __( 'The salon is receiving several requests. Please try again shortly.', 'yuguang-booking' ) );
		}

		try {
			$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
			$key = 'ygbk_rate_' . substr( hash_hmac( 'sha256', $ip, wp_salt( 'nonce' ) ), 0, 32 );
			$rate = YGBK_Logic::rate( get_transient( $key ), time(), (int) $settings['rate_limit'], HOUR_IN_SECONDS );
			if ( ! $rate['allowed'] ) {
				delete_option( 'ygbk_submit_lock' );
				self::fail( array(), array(), __( 'Too many requests. Please try again in one hour.', 'yuguang-booking' ) );
			}
			set_transient( $key, $rate['hits'], HOUR_IN_SECONDS );

			$result = YGBK_Logic::validate( $input, $settings, self::now() );
			if ( $result['errors'] ) {
				delete_option( 'ygbk_submit_lock' );
				self::fail( $result['data'], self::error_messages( $result['errors'], $settings ) );
			}

			global $wpdb;
			$table = self::table();
			$d     = $result['data'];
			$slot  = $d['date'] . ' ' . $d['time'];
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Plugin table name.
			$exists = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM %i WHERE active_slot = %s", $table, $slot ) );
			if ( $exists ) {
				delete_option( 'ygbk_submit_lock' );
				self::fail( $d, self::error_messages( array( 'time' => 'taken' ), $settings ) );
			}
			$receipt  = bin2hex( random_bytes( 20 ) );
			$suppress = $wpdb->suppress_errors( true );
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery -- Store a new booking in the plugin table.
			$inserted = $wpdb->insert(
				$table,
				array(
					'service'       => $d['service'],
					'booking_date'  => $d['date'],
					'time_slot'     => $d['time'],
					'customer_name' => $d['name'],
					'phone'         => $d['phone'],
					'line_id'       => $d['line'],
					'note'          => $d['note'],
					'status'        => 'pending',
					'active_slot'   => $slot,
					'email_status'  => 'off',
					'line_status'   => 'off',
					'receipt'       => hash( 'sha256', $receipt ),
					'created_at'    => current_time( 'mysql', true ),
				),
				array( '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s' )
			);
			$id = (int) $wpdb->insert_id;
			$wpdb->suppress_errors( $suppress );
			if ( ! $inserted ) {
				delete_option( 'ygbk_submit_lock' );
				// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching,WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Plugin table name.
				$taken = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM %i WHERE active_slot = %s", $table, $slot ) );
				if ( $taken ) {
					self::fail( $d, self::error_messages( array( 'time' => 'taken' ), $settings ) );
				}
				self::fail( $d, array(), __( 'The booking could not be saved. Please try again later.', 'yuguang-booking' ) );
			}
		} finally {
			delete_option( 'ygbk_submit_lock' );
		}

		self::notify( $id );
		set_transient( 'ygbk_ok_' . $receipt, $id, 30 * MINUTE_IN_SECONDS );
		self::redirect_back( 'ygbk_receipt', $receipt );
	}

	public static function rows( array $b, $private = true ) {
		$rows = array(
			__( 'Booking reference', 'yuguang-booking' ) => self::code( $b['id'] ),
			__( 'Service', 'yuguang-booking' )           => $b['service'],
			__( 'Requested time', 'yuguang-booking' )    => str_replace( '-', '/', $b['booking_date'] ) . ' ' . $b['time_slot'],
		);
		if ( $private ) {
			$rows[ __( 'Customer name', 'yuguang-booking' ) ] = $b['customer_name'];
			$rows[ __( 'Phone', 'yuguang-booking' ) ]         = YGBK_Logic::display_phone( $b['phone'] );
			$rows['LINE ID']                                  = $b['line_id'];
			$rows[ __( 'Note', 'yuguang-booking' ) ]          = $b['note'];
		}
		return $rows;
	}

	public static function email_content( array $b ) {
		$s = self::settings();
		return YGBK_Logic::email(
			$s['brand'],
			__( 'New booking request', 'yuguang-booking' ),
			__( 'A customer has submitted a booking request. Please contact the customer to confirm the appointment.', 'yuguang-booking' ),
			self::rows( $b ),
			__( 'Demo work｜Fictional brand. Design: ZØN', 'yuguang-booking' ),
			admin_url( 'admin.php?page=ygbk-bookings&ygbk_id=' . (int) $b['id'] ),
			__( 'View booking', 'yuguang-booking' )
		);
	}

	public static function send_line( array $s, $title, array $rows ) {
		if ( '' === $s['line_token'] || ! YGBK_Logic::valid_line_target( $s['line_target'] ) ) {
			return new WP_Error( 'ygbk_line_config', __( 'Please save the LINE channel access token and target ID first.', 'yuguang-booking' ) );
		}
		$bytes    = random_bytes( 16 );
		$bytes[6] = chr( ( ord( $bytes[6] ) & 0x0f ) | 0x40 );
		$bytes[8] = chr( ( ord( $bytes[8] ) & 0x3f ) | 0x80 );
		$hex      = bin2hex( $bytes );
		$uuid     = substr( $hex, 0, 8 ) . '-' . substr( $hex, 8, 4 ) . '-' . substr( $hex, 12, 4 ) . '-' . substr( $hex, 16, 4 ) . '-' . substr( $hex, 20 );
		$response = wp_remote_post(
			'https://api.line.me/v2/bot/message/push',
			array(
				'timeout'     => 10,
				'redirection' => 0,
				'headers'     => array(
					'Content-Type'      => 'application/json',
					'Authorization'     => 'Bearer ' . $s['line_token'],
					'X-Line-Retry-Key'  => $uuid,
				),
				'body'        => wp_json_encode( YGBK_Logic::line_payload( $s['line_target'], $title, $rows, __( 'Demo work｜Fictional brand. Design: ZØN', 'yuguang-booking' ) ) ),
				'data_format' => 'body',
			)
		);
		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'ygbk_line_network', __( 'Could not connect to LINE.', 'yuguang-booking' ) );
		}
		$code = (int) wp_remote_retrieve_response_code( $response );
		if ( $code < 200 || $code >= 300 ) {
			/* translators: %d: HTTP response status code */
			return new WP_Error( 'ygbk_line_response', sprintf( __( 'LINE returned an error (HTTP %d).', 'yuguang-booking' ), $code ) );
		}
		return true;
	}

	public static function notify( $id, $only_failed = false ) {
		global $wpdb;
		$b = self::get( $id );
		if ( ! $b ) {
			return;
		}
		$s       = self::settings();
		$changes = array();
		/* translators: 1: salon name, 2: booking reference */
		$subject = sprintf( __( '[%1$s] New booking request %2$s', 'yuguang-booking' ), $s['brand'], self::code( $id ) );

		if ( ! empty( $s['email_enabled'] ) && ( ! $only_failed || 'failed' === $b['email_status'] ) ) {
			$ok = wp_mail( $s['email_to'], $subject, self::email_content( $b ), array( 'Content-Type: text/html; charset=UTF-8' ) );
			$changes['email_status'] = $ok ? 'sent' : 'failed';
		}
		if ( ! empty( $s['line_enabled'] ) && ( ! $only_failed || 'failed' === $b['line_status'] ) ) {
			$result = self::send_line( $s, $subject, self::rows( $b ) );
			$changes['line_status'] = is_wp_error( $result ) ? 'failed' : 'sent';
		}
		if ( $changes ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery,WordPress.DB.DirectDatabaseQuery.NoCaching -- Update notification results.
			$wpdb->update( self::table(), $changes, array( 'id' => (int) $id ), array_fill( 0, count( $changes ), '%s' ), array( '%d' ) );
		}
	}

	public static function render() {
		static $count = 0;
		++$count;
		wp_enqueue_style( 'ygbk-front' );
		nocache_headers();
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound -- Standard constant used by caching plugins.
		}

		$s       = self::settings();
		$prefix  = 'ygbk-' . $count;
		$receipt = self::query( 'ygbk_receipt' );
		$error   = self::query( 'ygbk_error' );
		$booking = null;
		$state   = array(
			'data'    => array(),
			'errors'  => array(),
			'general' => '',
		);
		if ( 1 === $count && preg_match( '/^[a-f0-9]{40}$/D', $receipt ) ) {
			$id = get_transient( 'ygbk_ok_' . $receipt );
			if ( $id ) {
				$candidate = self::get( (int) $id );
				if ( $candidate && hash_equals( $candidate['receipt'], hash( 'sha256', $receipt ) ) ) {
					$booking = $candidate;
				}
			}
		}
		if ( 1 === $count && preg_match( '/^[a-f0-9]{40}$/D', $error ) ) {
			$saved = get_transient( 'ygbk_err_' . $error );
			if ( is_array( $saved ) ) {
				$state = $saved;
			}
		}

		$now      = self::now();
		$page_id  = get_queried_object_id();
		$page     = $page_id && 'publish' === get_post_status( $page_id ) ? (string) $page_id : 'home';
		if ( ! defined( 'REST_REQUEST' ) || ! REST_REQUEST ) {
			$reset = remove_query_arg( array( 'ygbk_receipt', 'ygbk_error' ) );
		} else {
			$reset = home_url( '/' );
		}

		ob_start();
		?>
		<div class="ygbk" id="<?php echo 1 === $count ? 'ygbk-booking' : esc_attr( $prefix ); ?>" lang="zh-Hant-TW">
		<?php if ( $booking ) : ?>
			<div class="ygbk-success" role="status">
				<span class="ygbk-check" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
				<h2><?php esc_html_e( 'Booking request received', 'yuguang-booking' ); ?></h2>
				<p><?php echo esc_html( $s['customer_note'] ); ?></p>
				<dl class="ygbk-summary">
				<?php foreach ( self::rows( $booking, false ) as $label => $value ) : ?>
					<div><dt><?php echo esc_html( $label ); ?></dt><dd><?php echo esc_html( $value ); ?></dd></div>
				<?php endforeach; ?>
				</dl>
				<a class="ygbk-link" href="<?php echo esc_url( $reset ); ?>"><?php esc_html_e( 'Make another booking', 'yuguang-booking' ); ?></a>
			</div>
		<?php else : ?>
			<div class="ygbk-heading">
				<h2><?php esc_html_e( 'Book an appointment', 'yuguang-booking' ); ?></h2>
				<p><?php esc_html_e( 'Choose a service and your preferred time. The salon will contact you to confirm.', 'yuguang-booking' ); ?></p>
			</div>
			<form class="ygbk-form" method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="ygbk_submit">
				<input type="hidden" name="ygbk_page" value="<?php echo esc_attr( $page ); ?>">
				<?php wp_nonce_field( 'ygbk_submit', 'ygbk_nonce' ); ?>
				<?php if ( $state['general'] || $state['errors'] ) : ?>
					<div class="ygbk-errors" role="alert">
						<strong><?php echo esc_html( $state['general'] ? $state['general'] : __( 'Please check the following fields.', 'yuguang-booking' ) ); ?></strong>
						<?php if ( $state['errors'] ) : ?>
						<ul>
						<?php foreach ( $state['errors'] as $field => $message ) : ?>
							<li><a href="#<?php echo esc_attr( $prefix . '-' . $field ); ?>"><?php echo esc_html( $message ); ?></a></li>
						<?php endforeach; ?>
						</ul>
						<?php endif; ?>
					</div>
				<?php endif; ?>
				<div class="ygbk-fields">
					<?php
					$value = static function ( $key ) use ( $state ) {
						return isset( $state['data'][ $key ] ) && is_string( $state['data'][ $key ] ) ? $state['data'][ $key ] : '';
					};
					$field_error = static function ( $key ) use ( $state, $prefix ) {
						if ( isset( $state['errors'][ $key ] ) ) {
							echo '<span class="ygbk-field-error" id="' . esc_attr( $prefix . '-' . $key . '-error' ) . '">' . esc_html( $state['errors'][ $key ] ) . '</span>';
						}
					};
					$invalid = static function ( $key ) use ( $state ) {
						return isset( $state['errors'][ $key ] );
					};
					$described = static function ( $key ) use ( $state, $prefix ) {
						return isset( $state['errors'][ $key ] ) ? $prefix . '-' . $key . '-error' : '';
					};
					?>
					<fieldset class="ygbk-field ygbk-full" id="<?php echo esc_attr( $prefix ); ?>-service" tabindex="-1">
						<legend><?php esc_html_e( 'Service', 'yuguang-booking' ); ?></legend>
						<div class="ygbk-services">
						<?php foreach ( YGBK_Logic::lines( $s['services'] ) as $service ) : ?>
							<label class="ygbk-choice"><input type="radio" name="ygbk_service" value="<?php echo esc_attr( $service ); ?>" required <?php checked( $value( 'service' ), $service ); ?>><span><?php echo esc_html( $service ); ?></span></label>
						<?php endforeach; ?>
						</div>
						<?php $field_error( 'service' ); ?>
					</fieldset>
					<div class="ygbk-field">
						<label for="<?php echo esc_attr( $prefix ); ?>-date"><?php esc_html_e( 'Date', 'yuguang-booking' ); ?></label>
						<input type="date" id="<?php echo esc_attr( $prefix ); ?>-date" name="ygbk_date" required min="<?php echo esc_attr( $now->format( 'Y-m-d' ) ); ?>" max="<?php echo esc_attr( $now->modify( '+' . (int) $s['days_ahead'] . ' days' )->format( 'Y-m-d' ) ); ?>" value="<?php echo esc_attr( $value( 'date' ) ); ?>" <?php echo $invalid( 'date' ) ? 'aria-invalid="true"' : ''; ?> aria-describedby="<?php echo esc_attr( $described( 'date' ) ); ?>">
						<?php $field_error( 'date' ); ?>
					</div>
					<div class="ygbk-field">
						<label for="<?php echo esc_attr( $prefix ); ?>-time"><?php esc_html_e( 'Time slot', 'yuguang-booking' ); ?></label>
						<select id="<?php echo esc_attr( $prefix ); ?>-time" name="ygbk_time" required <?php echo $invalid( 'time' ) ? 'aria-invalid="true"' : ''; ?> aria-describedby="<?php echo esc_attr( $described( 'time' ) ); ?>">
							<option value=""><?php esc_html_e( 'Choose a time', 'yuguang-booking' ); ?></option>
							<?php foreach ( YGBK_Logic::slots( $s['slots'] ) as $slot ) : ?>
								<option value="<?php echo esc_attr( $slot ); ?>" <?php selected( $value( 'time' ), $slot ); ?>><?php echo esc_html( $slot ); ?></option>
							<?php endforeach; ?>
						</select>
						<?php $field_error( 'time' ); ?>
					</div>
					<div class="ygbk-field">
						<label for="<?php echo esc_attr( $prefix ); ?>-name"><?php esc_html_e( 'Customer name', 'yuguang-booking' ); ?></label>
						<input type="text" autocomplete="name" maxlength="40" id="<?php echo esc_attr( $prefix ); ?>-name" name="ygbk_name" required value="<?php echo esc_attr( $value( 'name' ) ); ?>" <?php echo $invalid( 'name' ) ? 'aria-invalid="true"' : ''; ?> aria-describedby="<?php echo esc_attr( $described( 'name' ) ); ?>">
						<?php $field_error( 'name' ); ?>
					</div>
					<div class="ygbk-field">
						<label for="<?php echo esc_attr( $prefix ); ?>-phone"><?php esc_html_e( 'Phone', 'yuguang-booking' ); ?></label>
						<input type="tel" autocomplete="tel" inputmode="tel" maxlength="25" placeholder="0912-345-678" id="<?php echo esc_attr( $prefix ); ?>-phone" name="ygbk_phone" required value="<?php echo esc_attr( $value( 'phone' ) ); ?>" <?php echo $invalid( 'phone' ) ? 'aria-invalid="true"' : ''; ?> aria-describedby="<?php echo esc_attr( $described( 'phone' ) ); ?>">
						<?php $field_error( 'phone' ); ?>
					</div>
					<div class="ygbk-field ygbk-full">
						<label for="<?php echo esc_attr( $prefix ); ?>-line"><?php esc_html_e( 'LINE ID', 'yuguang-booking' ); ?> <span class="ygbk-optional"><?php esc_html_e( 'Optional', 'yuguang-booking' ); ?></span></label>
						<input type="text" maxlength="40" autocomplete="off" id="<?php echo esc_attr( $prefix ); ?>-line" name="ygbk_line" value="<?php echo esc_attr( $value( 'line' ) ); ?>" <?php echo $invalid( 'line' ) ? 'aria-invalid="true"' : ''; ?> aria-describedby="<?php echo esc_attr( $described( 'line' ) ); ?>">
						<?php $field_error( 'line' ); ?>
					</div>
					<div class="ygbk-field ygbk-full">
						<label for="<?php echo esc_attr( $prefix ); ?>-note"><?php esc_html_e( 'Note', 'yuguang-booking' ); ?> <span class="ygbk-optional"><?php esc_html_e( 'Optional', 'yuguang-booking' ); ?></span></label>
						<textarea rows="3" maxlength="500" id="<?php echo esc_attr( $prefix ); ?>-note" name="ygbk_note" <?php echo $invalid( 'note' ) ? 'aria-invalid="true"' : ''; ?> aria-describedby="<?php echo esc_attr( $described( 'note' ) ); ?>"><?php echo esc_textarea( $value( 'note' ) ); ?></textarea>
						<?php $field_error( 'note' ); ?>
					</div>
				</div>
				<div class="ygbk-trap" aria-hidden="true">
					<label for="<?php echo esc_attr( $prefix ); ?>-website"><?php esc_html_e( 'Leave this field empty', 'yuguang-booking' ); ?></label>
					<input type="text" id="<?php echo esc_attr( $prefix ); ?>-website" name="ygbk_website" value="" tabindex="-1" autocomplete="off">
				</div>
				<label class="ygbk-consent"><input type="checkbox" name="ygbk_consent" id="<?php echo esc_attr( $prefix ); ?>-consent" value="1" required><span><?php esc_html_e( 'I agree that the salon may use these details to handle my booking.', 'yuguang-booking' ); ?></span></label>
				<?php $field_error( 'consent' ); ?>
				<button type="submit" class="ygbk-submit"><?php esc_html_e( 'Send booking request', 'yuguang-booking' ); ?></button>
			</form>
		<?php endif; ?>
			<p class="ygbk-credit"><?php esc_html_e( 'Demo work｜Fictional brand. Design: ZØN', 'yuguang-booking' ); ?></p>
		</div>
		<?php
		return ob_get_clean();
	}
}
