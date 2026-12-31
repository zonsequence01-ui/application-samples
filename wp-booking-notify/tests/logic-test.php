<?php
/**
 * Standalone tests: php tests/logic-test.php
 */
define( 'ABSPATH', __DIR__ . '/' );
require dirname( __DIR__ ) . '/yuguang-booking/includes/logic.php';

$passed = 0;
$failed = 0;
function check( $name, $condition ) {
	global $passed, $failed;
	if ( $condition ) {
		++$passed;
		echo 'PASS ' . $name . "\n";
	} else {
		++$failed;
		echo 'FAIL ' . $name . "\n";
	}
}

$settings = array(
	'services'   => "剪髮\n染髮",
	'slots'      => "10:30\n14:30",
	'weekdays'   => array( 2, 3, 4, 5, 6, 7 ),
	'days_ahead' => 30,
);
$now = new DateTimeImmutable( '2026-12-31 12:00', new DateTimeZone( 'Asia/Taipei' ) );
$valid = array(
	'service' => '剪髮',
	'date'    => '2027-01-02',
	'time'    => '10:30',
	'name'    => '林小姐（示範）',
	'phone'   => '0900-000-001',
	'line'    => 'demo_lin',
	'note'    => '',
	'consent' => '1',
);
function run_case( array $changes, $field, $expected ) {
	global $valid, $settings, $now;
	$result = YGBK_Logic::validate( array_merge( $valid, $changes ), $settings, $now );
	$actual = isset( $result['errors'][ $field ] ) ? $result['errors'][ $field ] : null;
	return $actual === $expected;
}

$result = YGBK_Logic::validate( $valid, $settings, $now );
check( 'Valid booking accepted', array() === $result['errors'] );
check( 'Phone normalized during validation', '0900000001' === $result['data']['phone'] );
check( 'Unknown service rejected', run_case( array( 'service' => '未知服務' ), 'service', 'service' ) );
check( 'Impossible date rejected', run_case( array( 'date' => '2027-02-30' ), 'date', 'date' ) );
check( 'Past date rejected', run_case( array( 'date' => '2026-12-30' ), 'date', 'date' ) );
check( 'Date beyond booking window rejected', run_case( array( 'date' => '2027-02-02' ), 'date', 'date' ) );
check( 'Last day of booking window accepted', run_case( array( 'date' => '2027-01-30' ), 'date', null ) );
check( 'Closed day rejected', run_case( array( 'date' => '2027-01-04' ), 'date', 'closed' ) );
check( 'Unknown time slot rejected', run_case( array( 'time' => '12:00' ), 'time', 'time' ) );
check( 'Earlier time today rejected', run_case( array( 'date' => '2026-12-31', 'time' => '10:30' ), 'time', 'past' ) );
check( 'Later time today accepted', run_case( array( 'date' => '2026-12-31', 'time' => '14:30' ), 'time', null ) );
check( 'Empty name rejected', run_case( array( 'name' => '' ), 'name', 'name' ) );
check( 'Long Chinese name rejected', run_case( array( 'name' => str_repeat( '王', 41 ) ), 'name', 'name' ) );
check( 'Array input rejected', run_case( array( 'name' => array( 'x' ) ), 'name', 'invalid' ) );
check( 'Invalid phone rejected', run_case( array( 'phone' => '12345' ), 'phone', 'phone' ) );
check( 'Optional LINE ID accepted', run_case( array( 'line' => '' ), 'line', null ) );
check( 'LINE ID with spaces rejected', run_case( array( 'line' => 'demo lin' ), 'line', 'line' ) );
check( 'Long note rejected', run_case( array( 'note' => str_repeat( '字', 501 ) ), 'note', 'note' ) );
check( 'Consent required', run_case( array( 'consent' => '' ), 'consent', 'consent' ) );

check( 'International phone converted', '0912345678' === YGBK_Logic::normalize_phone( '+886 912 345 678' ) );
check( 'Full-width phone converted', '0912345678' === YGBK_Logic::normalize_phone( '０９１２３４５６７８' ) );
check( 'Landline accepted', '0223456789' === YGBK_Logic::normalize_phone( '02-2345-6789' ) );
check( 'HTML and scripts removed', '安全' === YGBK_Logic::clean( '<script>alert(1)</script><b>安全</b>' ) );
check( 'Header control characters removed', false === strpos( YGBK_Logic::clean( "姓名\r\nBcc: test" ), "\n" ) );
check( 'Multiline note preserved', "第一行\n第二行" === YGBK_Logic::clean( "第一行\r\n第二行", true ) );
check( 'Invalid UTF-8 removed', '' === YGBK_Logic::clean( "\xFF" ) );
check( 'Slots filtered and sorted', array( '09:00', '14:30' ) === YGBK_Logic::slots( "14:30\n25:00\n09:00\n14:30" ) );
check( 'Leap day accepted', YGBK_Logic::valid_date( '2028-02-29' ) );

$state = array();
for ( $i = 0; $i < 3; ++$i ) {
	$r = YGBK_Logic::rate( $state, 1000 + $i, 3, 3600 );
	$state = $r['hits'];
}
check( 'Requests within limit allowed', $r['allowed'] && 3 === count( $state ) );
check( 'Request above limit blocked', ! YGBK_Logic::rate( $state, 1010, 3, 3600 )['allowed'] );
check( 'Expired requests release limit', YGBK_Logic::rate( $state, 5000, 3, 3600 )['allowed'] );

foreach ( array( '=1+1', '+SUM(1)', '-2', '@cmd', '  =1', "\t=1", '＝1' ) as $i => $cell ) {
	check( 'CSV formula neutralized ' . ( $i + 1 ), "'" . $cell === YGBK_Logic::csv_cell( $cell ) );
}
check( 'Normal CSV text unchanged', '林小姐' === YGBK_Logic::csv_cell( '林小姐' ) );

$email = YGBK_Logic::email( '嶼光髮廊', '新預約', '請確認', array( '備註' => '<img src=x onerror="alert(1)">' ), '示範作品｜虛構品牌，設計：ZØN' );
check( 'Email escapes customer content', false === strpos( $email, '<img' ) && false !== strpos( $email, '&lt;img' ) );
check( 'Email contains demo credit', false !== strpos( $email, '示範作品｜虛構品牌' ) );

$target = 'U' . str_repeat( 'a', 32 );
check( 'LINE user ID accepted', YGBK_Logic::valid_line_target( $target ) );
check( 'LINE group ID accepted', YGBK_Logic::valid_line_target( 'C' . str_repeat( '1', 32 ) ) );
check( 'Invalid LINE target rejected', ! YGBK_Logic::valid_line_target( 'personal-line-id' ) );
$payload = YGBK_Logic::line_payload( $target, '新預約', array( '服務' => '剪髮', '備註' => '' ), '示範' );
check( 'LINE payload structure', $target === $payload['to'] && 'text' === $payload['messages'][0]['type'] );
check( 'LINE payload omits empty fields', false === strpos( $payload['messages'][0]['text'], '備註' ) );
$long = YGBK_Logic::line_payload( $target, '新預約', array( '備註' => str_repeat( '😀', 6000 ) ) );
check( 'LINE message length limited', strlen( mb_convert_encoding( $long['messages'][0]['text'], 'UTF-16LE', 'UTF-8' ) ) / 2 <= 5000 );

echo "結果：{$passed}/" . ( $passed + $failed ) . " 通過\n";
exit( $failed ? 1 : 0 );
