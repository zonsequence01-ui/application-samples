<?php
/**
 * Validation and formatting without WordPress dependencies.
 *
 * @package YuguangBooking
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class YGBK_Logic {
	public static function len( $s ) {
		return preg_match_all( '/./us', (string) $s );
	}

	public static function cut( $s, $n ) {
		preg_match_all( '/./us', (string) $s, $m );
		return implode( '', array_slice( $m[0], 0, $n ) );
	}

	public static function clean( $value, $multiline = false ) {
		if ( ! is_scalar( $value ) || is_bool( $value ) ) {
			return '';
		}
		$s = (string) $value;
		if ( ! preg_match( '//u', $s ) ) {
			return '';
		}
		$s = preg_replace( '/<(script|style)\b[^>]*>.*?<\/\1\s*>/is', '', $s );
		// The pure logic also runs in standalone tests without WordPress.
		$s = function_exists( 'wp_strip_all_tags' ) ? wp_strip_all_tags( $s ) : preg_replace( '/<[^>]*>/u', '', $s );
		$s = str_replace( array( "\r\n", "\r" ), "\n", $s );
		$s = preg_replace( $multiline ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/', $multiline ? '' : ' ', $s );
		return trim( str_replace( array( '<', '>' ), '', $s ) );
	}

	public static function lines( $text, $max = 30, $length = 80 ) {
		if ( ! is_string( $text ) ) {
			return array();
		}
		$out = array();
		foreach ( preg_split( '/\R/u', $text ) as $line ) {
			$line = self::cut( self::clean( $line ), $length );
			if ( '' !== $line && ! in_array( $line, $out, true ) ) {
				$out[] = $line;
			}
			if ( count( $out ) >= $max ) {
				break;
			}
		}
		return $out;
	}

	public static function slots( $text ) {
		$out = array();
		foreach ( self::lines( $text ) as $line ) {
			if ( preg_match( '/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/D', $line ) ) {
				$out[] = $line;
			}
		}
		sort( $out );
		return $out;
	}

	public static function normalize_phone( $phone ) {
		$phone = str_replace(
			array( '０', '１', '２', '３', '４', '５', '６', '７', '８', '９', '＋', '－', '　' ),
			array( '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '-', ' ' ),
			$phone
		);
		$phone = preg_replace( '/[\s()\-]/u', '', $phone );
		if ( 0 === strpos( $phone, '+886' ) ) {
			$phone = '0' . ltrim( substr( $phone, 4 ), '0' );
		} elseif ( 0 === strpos( $phone, '886' ) ) {
			$phone = '0' . ltrim( substr( $phone, 3 ), '0' );
		}
		return preg_match( '/^(?:09[0-9]{8}|0[2-8][0-9]{7,8})$/D', $phone ) ? $phone : '';
	}

	public static function valid_date( $date ) {
		if ( ! is_string( $date ) || ! preg_match( '/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/D', $date, $m ) ) {
			return false;
		}
		return checkdate( (int) $m[2], (int) $m[3], (int) $m[1] );
	}

	public static function validate( array $input, array $settings, DateTimeImmutable $now ) {
		$data = array();
		$errors = array();
		foreach ( array( 'service', 'date', 'time', 'name', 'phone', 'line', 'note' ) as $key ) {
			$raw = array_key_exists( $key, $input ) ? $input[ $key ] : '';
			if ( ! is_string( $raw ) ) {
				$errors[ $key ] = 'invalid';
				$raw = '';
			}
			$data[ $key ] = self::clean( $raw, 'note' === $key );
		}

		$services = self::lines( $settings['services'] );
		$slots    = self::slots( $settings['slots'] );
		if ( ! in_array( $data['service'], $services, true ) ) {
			$errors['service'] = 'service';
		}

		$today = $now->format( 'Y-m-d' );
		$last  = $now->modify( '+' . (int) $settings['days_ahead'] . ' days' )->format( 'Y-m-d' );
		if ( ! self::valid_date( $data['date'] ) || $data['date'] < $today || $data['date'] > $last ) {
			$errors['date'] = 'date';
		} else {
			$d = new DateTimeImmutable( $data['date'], $now->getTimezone() );
			$days = array_map( 'intval', $settings['weekdays'] );
			if ( ! in_array( (int) $d->format( 'N' ), $days, true ) ) {
				$errors['date'] = 'closed';
			}
		}

		if ( ! in_array( $data['time'], $slots, true ) ) {
			$errors['time'] = 'time';
		} elseif ( ! isset( $errors['date'] ) ) {
			$start = new DateTimeImmutable( $data['date'] . ' ' . $data['time'], $now->getTimezone() );
			if ( $start <= $now ) {
				$errors['time'] = 'past';
			}
		}

		if ( '' === $data['name'] || self::len( $data['name'] ) > 40 ) {
			$errors['name'] = 'name';
		}
		$phone = self::normalize_phone( $data['phone'] );
		if ( '' === $phone ) {
			$errors['phone'] = 'phone';
		} else {
			$data['phone'] = $phone;
		}
		if ( '' !== $data['line'] && ( self::len( $data['line'] ) > 40 || preg_match( '/\s/u', $data['line'] ) ) ) {
			$errors['line'] = 'line';
		}
		if ( self::len( $data['note'] ) > 500 ) {
			$errors['note'] = 'note';
		}
		if ( ! isset( $input['consent'] ) || '1' !== $input['consent'] ) {
			$errors['consent'] = 'consent';
		}
		foreach ( array( 'service', 'date', 'time', 'name', 'phone', 'line', 'note' ) as $key ) {
			if ( array_key_exists( $key, $input ) && ! is_string( $input[ $key ] ) ) {
				$errors[ $key ] = 'invalid';
			}
		}
		return array( 'data' => $data, 'errors' => $errors );
	}

	public static function rate( $state, $now, $limit, $window ) {
		$state = is_array( $state ) ? $state : array();
		$hits  = array();
		foreach ( $state as $t ) {
			if ( (int) $t > $now - $window ) {
				$hits[] = (int) $t;
			}
		}
		$allowed = count( $hits ) < $limit;
		if ( $allowed ) {
			$hits[] = (int) $now;
		}
		return array( 'allowed' => $allowed, 'hits' => $hits );
	}

	public static function csv_cell( $value ) {
		$value = (string) $value;
		// Prevent spreadsheet applications from interpreting customer input as formulas.
		if ( preg_match( '/^[\s\x00-\x1F]*[=+\-@＝＋－＠]/u', $value ) || preg_match( '/^[\t\r\n]/', $value ) ) {
			return "'" . $value;
		}
		return $value;
	}

	public static function display_phone( $phone ) {
		if ( preg_match( '/^(09[0-9]{2})([0-9]{3})([0-9]{3})$/D', (string) $phone, $m ) ) {
			return $m[1] . '-' . $m[2] . '-' . $m[3];
		}
		return (string) $phone;
	}

	public static function valid_line_target( $target ) {
		return is_string( $target ) && 1 === preg_match( '/^[UCR][0-9a-f]{32}$/D', $target );
	}

	public static function html( $value, $multiline = false ) {
		$escaped = htmlspecialchars( (string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8' );
		return $multiline ? nl2br( $escaped, false ) : $escaped;
	}

	public static function email( $brand, $title, $intro, array $rows, $footer, $admin_url = '', $button = '' ) {
		$body = '';
		foreach ( $rows as $label => $value ) {
			$body .= '<tr><th scope="row" style="width:110px;padding:12px 16px 12px 0;border-bottom:1px solid #e7dfd6;text-align:left;vertical-align:top;font-weight:600;color:#665b54;">'
				. self::html( $label ) . '</th><td style="padding:12px 0;border-bottom:1px solid #e7dfd6;vertical-align:top;color:#2c2421;word-break:break-word;">'
				. self::html( '' === (string) $value ? '—' : $value, true ) . '</td></tr>';
		}
		$action = '';
		if ( $admin_url ) {
			$action = '<p style="margin:28px 0 8px;"><a href="' . self::html( $admin_url )
				. '" style="display:inline-block;background:#763d32;color:#ffffff;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:700;">'
				. self::html( $button ) . '</a></p>';
		}
		return '<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'
			. self::html( $title ) . '</title></head><body style="margin:0;padding:32px 16px;background:#f3eee7;font-family:Arial,\'Noto Sans TC\',\'Microsoft JhengHei\',sans-serif;line-height:1.7;">'
			. '<table role="presentation" width="100%" style="max-width:620px;margin:0 auto;border-collapse:collapse;background:#fffdfa;"><tr><td style="background:#3f302b;color:#fffaf2;padding:28px 32px;font-size:23px;font-family:Georgia,\'Noto Serif TC\',serif;">'
			. self::html( $brand ) . '</td></tr><tr><td style="padding:30px 32px;">'
			. '<h1 style="font-size:25px;line-height:1.4;margin:0 0 12px;color:#2c2421;">' . self::html( $title ) . '</h1>'
			. '<p style="margin:0 0 22px;color:#554943;font-size:16px;">' . self::html( $intro ) . '</p>'
			. '<table width="100%" style="border-collapse:collapse;font-size:16px;">' . $body . '</table>'
			. $action . '</td></tr><tr><td style="padding:18px 32px;background:#eee5da;color:#5b4d45;font-size:14px;">'
			. self::html( $footer ) . '</td></tr></table></body></html>';
	}

	public static function line_payload( $target, $title, array $rows, $footer = '' ) {
		$lines = array( $title );
		foreach ( $rows as $label => $value ) {
			if ( '' !== (string) $value ) {
				$lines[] = $label . '：' . $value;
			}
		}
		if ( '' !== $footer ) {
			$lines[] = '';
			$lines[] = $footer;
		}
		$text = implode( "\n", $lines );
		// LINE limits text messages to 5,000 UTF-16 code units.
		$encoded = function_exists( 'mb_convert_encoding' ) ? mb_convert_encoding( $text, 'UTF-16LE', 'UTF-8' ) : json_encode( $text );
		if ( function_exists( 'mb_convert_encoding' ) && strlen( $encoded ) / 2 > 4800 ) {
			$text = self::cut( $text, 2400 );
		} elseif ( ! function_exists( 'mb_convert_encoding' ) && self::len( $text ) > 2400 ) {
			$text = self::cut( $text, 2400 );
		}
		return array(
			'to'       => (string) $target,
			'messages' => array( array( 'type' => 'text', 'text' => $text ) ),
		);
	}
}
