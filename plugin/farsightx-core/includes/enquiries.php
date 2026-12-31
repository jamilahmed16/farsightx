<?php
/**
 * Advertising enquiries: form, storage in wp-admin, and email notification.
 *
 * @package farsightx-core
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	function () {
		// Personal data: only administrators can see it, and nothing is public.
		$admin_only = array_fill_keys( array( 'edit_post', 'read_post', 'delete_post', 'edit_posts', 'edit_others_posts', 'publish_posts', 'read_private_posts', 'delete_posts' ), 'manage_options' );
		register_post_type(
			'fsx_enquiry',
			array(
				'labels'       => array(
					'name'          => __( 'Enquiries', 'farsightx-core' ),
					'singular_name' => __( 'Enquiry', 'farsightx-core' ),
					'edit_item'     => __( 'Enquiry', 'farsightx-core' ),
					'not_found'     => __( 'No enquiries yet.', 'farsightx-core' ),
				),
				'public'       => false,
				'show_ui'      => true,
				'menu_icon'    => 'dashicons-email',
				'supports'     => array( 'title', 'editor' ),
				'capabilities' => $admin_only + array( 'create_posts' => 'do_not_allow' ),
				'map_meta_cap' => false,
			)
		);
	}
);

add_action(
	'admin_init',
	function () {
		register_setting(
			'general',
			'fsx_enquiry_email',
			array(
				'type'              => 'string',
				'sanitize_callback' => 'sanitize_email',
			)
		);
		add_settings_field(
			'fsx_enquiry_email',
			__( 'Send advertising enquiries to', 'farsightx-core' ),
			function () {
				printf(
					'<input type="email" class="regular-text" id="fsx_enquiry_email" name="fsx_enquiry_email" value="%s"><p class="description">%s</p>',
					esc_attr( get_option( 'fsx_enquiry_email', '' ) ),
					esc_html__( 'Leave empty to use the administration email address. Every enquiry is also saved under Enquiries.', 'farsightx-core' )
				);
			},
			'general',
			'default',
			array( 'label_for' => 'fsx_enquiry_email' )
		);
	}
);

/**
 * State of the submission in this request, shared between the handler and the block.
 *
 * @param array|null $set New state.
 * @return array{values: array, errors: array}
 */
function fsx_form_state( $set = null ) {
	static $state = array(
		'values' => array(),
		'errors' => array(),
	);
	if ( null !== $set ) {
		$state = $set;
	}
	return $state;
}

/*
 * There is no nonce on purpose: visitors are anonymous, so it would protect nothing,
 * and page caches would serve expired ones and block real enquiries.
 */
// phpcs:disable WordPress.Security.NonceVerification
add_action(
	'template_redirect',
	function () {
		if ( ! isset( $_POST['fsx_enquiry'] ) ) {
			return;
		}
		$text   = function ( $key, $max ) {
			return isset( $_POST[ $key ] ) && is_string( $_POST[ $key ] ) ? mb_substr( sanitize_textarea_field( wp_unslash( $_POST[ $key ] ) ), 0, $max ) : '';
		};
		$line   = function ( $key, $max ) use ( $text ) {
			return sanitize_text_field( $text( $key, $max ) );
		};
		$values = array(
			'name'         => $line( 'fsx_name', 120 ),
			'email'        => $line( 'fsx_email', 200 ),
			'company'      => $line( 'fsx_company', 160 ),
			'message'      => $text( 'fsx_message', 5000 ),
			'publications' => isset( $_POST['fsx_pubs'] ) ? array_filter( array_map( 'absint', (array) $_POST['fsx_pubs'] ) ) : array(),
		);
		$errors = array();
		if ( '' === $values['name'] ) {
			$errors['name'] = __( 'Enter your name.', 'farsightx-core' );
		}
		if ( ! is_email( $values['email'] ) ) {
			$errors['email'] = __( 'Enter an email address we can reply to, such as name@company.com.', 'farsightx-core' );
		}
		if ( '' === $values['message'] ) {
			$errors['message'] = __( 'Tell us briefly what you want to advertise.', 'farsightx-core' );
		}

		$done = add_query_arg( 'enquiry', 'sent', get_permalink( get_queried_object_id() ) ) . '#enquiry';

		// Bots fill the hidden field. Let them think it worked.
		if ( '' !== $line( 'fsx_website', 200 ) ) {
			wp_safe_redirect( $done );
			exit;
		}

		$ip    = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
		$limit = 'fsx_rate_' . md5( wp_salt() . $ip );
		$count = (int) get_transient( $limit );
		if ( ! $errors && $count >= 10 ) {
			$errors['form'] = __( 'Too many enquiries were sent from your connection. Please try again in an hour.', 'farsightx-core' );
		}
		if ( ! $errors && ! fsx_store_enquiry( $values ) ) {
			$errors['form'] = __( 'Your enquiry could not be saved. Please try again.', 'farsightx-core' );
		}
		if ( $errors ) {
			fsx_form_state( compact( 'values', 'errors' ) );
			return;
		}
		set_transient( $limit, $count + 1, HOUR_IN_SECONDS );
		wp_safe_redirect( $done );
		exit;
	}
);

/**
 * Save the enquiry, then email it. A failed email never loses the enquiry.
 *
 * @param array $values Clean values.
 * @return bool Whether it was saved.
 */
function fsx_store_enquiry( $values ) {
	$names = array();
	foreach ( fsx_get_publications() as $item ) {
		if ( in_array( $item->ID, $values['publications'], true ) ) {
			$names[] = html_entity_decode( get_the_title( $item ), ENT_QUOTES, 'UTF-8' );
		}
	}
	$body = sprintf(
		"%s: %s\n%s: %s\n%s: %s\n%s: %s\n\n%s",
		__( 'Name', 'farsightx-core' ),
		$values['name'],
		__( 'Email', 'farsightx-core' ),
		$values['email'],
		__( 'Company', 'farsightx-core' ),
		$values['company'] ? $values['company'] : '-',
		__( 'Publications', 'farsightx-core' ),
		$names ? implode( ', ', $names ) : __( 'Not sure yet', 'farsightx-core' ),
		$values['message']
	);
	$from = $values['company'] ? $values['name'] . ', ' . $values['company'] : $values['name'];
	$id   = wp_insert_post(
		wp_slash(
			array(
				'post_type'    => 'fsx_enquiry',
				'post_status'  => 'private',
				'post_title'   => $from,
				'post_content' => esc_html( $body ),
			)
		)
	);
	if ( ! $id ) {
		return false;
	}
	$to = get_option( 'fsx_enquiry_email' );
	/* translators: %s: sender. */
	wp_mail( $to ? $to : get_option( 'admin_email' ), sprintf( __( 'Advertising enquiry from %s', 'farsightx-core' ), $from ), $body, array( 'Reply-To: ' . $values['email'] ) );
	return true;
}

/** Block: enquiry form. */
function fsx_render_enquiry_form() {
	$state  = fsx_form_state();
	$values = $state['values'] + array(
		'name'         => '',
		'email'        => '',
		'company'      => '',
		'message'      => '',
		'publications' => isset( $_GET['interested_in'] ) ? array( absint( $_GET['interested_in'] ) ) : array(),
	);
	$errors = $state['errors'];

	if ( isset( $_GET['enquiry'] ) && 'sent' === $_GET['enquiry'] && ! $errors ) {
		return '<div ' . fsx_wrap() . '><div class="fsx-status" role="status"><h3>' . esc_html__( 'Enquiry sent', 'farsightx-core' ) . '</h3><p>' . esc_html__( 'Thank you. We will reply to the email address you gave.', 'farsightx-core' ) . '</p></div></div>';
	}

	$field = function ( $key, $label, $type, $autocomplete, $css_class = '' ) use ( $values, $errors ) {
		$attrs = sprintf(
			'id="fsx-%1$s" name="fsx_%1$s" autocomplete="%2$s"%3$s%4$s',
			$key,
			$autocomplete,
			'company' === $key ? '' : ' required',
			isset( $errors[ $key ] ) ? ' aria-invalid="true" aria-describedby="fsx-' . $key . '-error"' : ''
		);
		$input = 'textarea' === $type
			? "<textarea rows=\"6\" $attrs>" . esc_textarea( $values[ $key ] ) . '</textarea>'
			: "<input type=\"$type\" value=\"" . esc_attr( $values[ $key ] ) . "\" $attrs>";
		$error = isset( $errors[ $key ] ) ? '<span class="fsx-error" id="fsx-' . $key . '-error">' . esc_html( $errors[ $key ] ) . '</span>' : '';
		return '<div class="' . $css_class . '"><label for="fsx-' . $key . '">' . esc_html( $label ) . '</label>' . $input . $error . '</div>';
	};

	$checks = '';
	foreach ( fsx_get_publications() as $item ) {
		$checks .= sprintf(
			'<label class="fsx-check"><input type="checkbox" name="fsx_pubs[]" value="%d"%s> <span>%s</span></label>',
			$item->ID,
			checked( in_array( $item->ID, $values['publications'], true ), true, false ),
			esc_html( get_the_title( $item ) ) . ( fsx_is_soon( $item->ID ) ? ' <span class="fsx-note">' . esc_html__( '(launching soon)', 'farsightx-core' ) . '</span>' : '' )
		);
	}

	$privacy = get_privacy_policy_url();
	$notice  = isset( $errors['form'] ) ? $errors['form'] : __( 'Your enquiry was not sent. Check the fields marked below.', 'farsightx-core' );

	return '<div ' . fsx_wrap() . '><form class="fsx-form" method="post" action="#enquiry">'
		. ( $errors ? '<p class="fsx-status" role="alert">' . esc_html( $notice ) . '</p>' : '' )
		. $field( 'name', __( 'Name', 'farsightx-core' ), 'text', 'name', 'fsx-half' )
		. $field( 'email', __( 'Work email', 'farsightx-core' ), 'email', 'email', 'fsx-half' )
		. $field( 'company', __( 'Company (optional)', 'farsightx-core' ), 'text', 'organization' )
		. ( $checks ? '<fieldset><legend>' . esc_html__( 'Publications you are interested in', 'farsightx-core' ) . '</legend><div class="fsx-checks">' . $checks . '</div></fieldset>' : '' )
		. $field( 'message', __( 'What do you want to advertise, and to whom?', 'farsightx-core' ), 'textarea', 'off' )
		. '<div class="fsx-hp" aria-hidden="true"><label>Website <input type="text" name="fsx_website" tabindex="-1" autocomplete="off"></label></div>'
		. '<p class="fsx-note">' . esc_html__( 'We use these details only to answer your enquiry.', 'farsightx-core' ) . ( $privacy ? ' <a href="' . esc_url( $privacy ) . '">' . esc_html__( 'Privacy policy', 'farsightx-core' ) . '</a>' : '' ) . '</p>'
		. '<button class="wp-element-button" type="submit" name="fsx_enquiry" value="1">' . esc_html__( 'Send enquiry', 'farsightx-core' ) . '</button></form></div>';
}
// phpcs:enable
