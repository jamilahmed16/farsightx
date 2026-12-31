<?php
/**
 * Publications: content type, advertising details, and the blocks that show them.
 *
 * @package farsightx-core
 */

defined( 'ABSPATH' ) || exit;

/**
 * Advertising details stored for each publication. Empty ones are never shown to visitors.
 *
 * @return array<string, array{0: string, 1: string}> Meta key => label, help text.
 */
function fsx_fields() {
	return array(
		'fsx_audience' => array( __( 'Who reads it', 'farsightx-core' ), __( 'One sentence an advertiser would care about.', 'farsightx-core' ) ),
		'fsx_reach'    => array( __( 'Monthly reach', 'farsightx-core' ), __( 'Use a figure you can evidence, with its source and month.', 'farsightx-core' ) ),
		'fsx_formats'  => array( __( 'Advertising available', 'farsightx-core' ), __( 'For example: display, sponsored articles, newsletter.', 'farsightx-core' ) ),
		'fsx_url'      => array( __( 'Website', 'farsightx-core' ), __( 'Full address, starting with https://', 'farsightx-core' ) ),
	);
}

/** Register the Publication content type. */
function fsx_register_publications() {
	register_post_type(
		'publication',
		array(
			'labels'       => array(
				'name'          => __( 'Publications', 'farsightx-core' ),
				'singular_name' => __( 'Publication', 'farsightx-core' ),
				'add_new_item'  => __( 'Add publication', 'farsightx-core' ),
				'edit_item'     => __( 'Edit publication', 'farsightx-core' ),
				'not_found'     => __( 'No publications yet.', 'farsightx-core' ),
			),
			'public'       => true,
			'show_in_rest' => true,
			'menu_icon'    => 'dashicons-megaphone',
			'has_archive'  => 'publications',
			'rewrite'      => array(
				'slug'       => 'publications',
				'with_front' => false,
			),
			'supports'     => array( 'title', 'editor', 'excerpt', 'thumbnail', 'page-attributes', 'revisions' ),
		)
	);
}
add_action( 'init', 'fsx_register_publications' );

add_action(
	'add_meta_boxes_publication',
	function () {
		add_meta_box( 'fsx-details', __( 'Advertising details', 'farsightx-core' ), 'fsx_details_box', 'publication', 'normal', 'high' );
	}
);

/**
 * Fields shown under the editor.
 *
 * @param WP_Post $post Publication being edited.
 */
function fsx_details_box( $post ) {
	wp_nonce_field( 'fsx_details', 'fsx_details_nonce' );
	foreach ( fsx_fields() as $key => $field ) {
		printf(
			'<p><label for="%1$s"><strong>%2$s</strong></label><br><input class="widefat" type="%5$s" id="%1$s" name="%1$s" value="%3$s"><span class="description">%4$s</span></p>',
			esc_attr( $key ),
			esc_html( $field[0] ),
			esc_attr( get_post_meta( $post->ID, $key, true ) ),
			esc_html( $field[1] ),
			'fsx_url' === $key ? 'url' : 'text'
		);
	}
}

add_action(
	'save_post_publication',
	function ( $post_id ) {
		if ( wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
			return;
		}
		// Give each publication one of the four stand-in covers, and keep it.
		if ( ! get_post_meta( $post_id, '_fsx_field', true ) && 'auto-draft' !== get_post_status( $post_id ) ) {
			$next = (int) get_option( 'fsx_next_field', 0 );
			update_post_meta( $post_id, '_fsx_field', $next % 4 + 1 );
			update_option( 'fsx_next_field', $next + 1, false );
		}
		if ( ! isset( $_POST['fsx_details_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['fsx_details_nonce'] ), 'fsx_details' ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		foreach ( array_keys( fsx_fields() ) as $key ) {
			$raw   = isset( $_POST[ $key ] ) ? wp_unslash( $_POST[ $key ] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- sanitized on the next line.
			$value = 'fsx_url' === $key ? esc_url_raw( $raw, array( 'http', 'https' ) ) : sanitize_text_field( $raw );
			update_post_meta( $post_id, $key, $value );
		}
	}
);

/**
 * Published publications, in the order set in wp-admin.
 *
 * @return WP_Post[]
 */
function fsx_get_publications() {
	return get_posts(
		array(
			'post_type'      => 'publication',
			'posts_per_page' => 100,
			'orderby'        => array(
				'menu_order' => 'ASC',
				'title'      => 'ASC',
			),
		)
	);
}

/**
 * The publication's cover: its featured image, or stand-in artwork from the theme.
 *
 * @param int    $post_id Publication.
 * @param string $loading Loading attribute.
 * @return string
 */
function fsx_cover_image( $post_id, $loading = 'lazy' ) {
	if ( has_post_thumbnail( $post_id ) ) {
		return get_the_post_thumbnail( $post_id, 'full', array( 'loading' => $loading ) );
	}
	$field = max( 1, min( 4, (int) get_post_meta( $post_id, '_fsx_field', true ) ) );
	$file  = "assets/images/field-$field.webp";
	return file_exists( get_theme_file_path( $file ) )
		? sprintf( '<img src="%s" alt="" width="1600" height="900" loading="%s" decoding="async">', esc_url( get_theme_file_uri( $file ) ), esc_attr( $loading ) )
		: '';
}

/**
 * A note only people who can edit the site see.
 *
 * @param string $text Message.
 * @return string
 */
function fsx_editor_hint( $text ) {
	return current_user_can( 'edit_posts' ) ? '<p class="fsx-editor-hint">' . esc_html( $text ) . '</p>' : '';
}

/**
 * Wrapper attributes. They need a block being rendered, which REST previews also provide.
 *
 * @param string $css_class Extra class.
 * @return string
 */
function fsx_wrap( $css_class = '' ) {
	return get_block_wrapper_attributes( $css_class ? array( 'class' => $css_class ) : array() );
}

/**
 * The publication a block refers to.
 *
 * @param WP_Block $block Block.
 * @return int Zero when there is none.
 */
function fsx_block_publication( $block ) {
	$id = isset( $block->context['postId'] ) ? (int) $block->context['postId'] : (int) get_the_ID();
	return 'publication' === get_post_type( $id ) ? $id : 0;
}

/** Block: all publications. */
function fsx_render_publications() {
	$items = fsx_get_publications();
	if ( ! $items ) {
		return fsx_editor_hint( __( 'Your publications will appear here once you publish them under Publications in wp-admin. Visitors do not see this message.', 'farsightx-core' ) );
	}
	$html = '';
	$tag  = is_front_page() ? 'h3' : 'h2'; // Under a section heading on the front page, directly under the title elsewhere.
	foreach ( $items as $item ) {
		$reach = get_post_meta( $item->ID, 'fsx_reach', true );
		$html .= sprintf(
			'<li class="fsx-pub"><div class="fsx-pub__frame">%1$s</div><%6$s class="fsx-pub__title"><a href="%2$s">%3$s</a></%6$s>%4$s%5$s</li>',
			fsx_cover_image( $item->ID ),
			esc_url( get_permalink( $item ) ),
			esc_html( get_the_title( $item ) ),
			$item->post_excerpt ? '<p>' . esc_html( $item->post_excerpt ) . '</p>' : '',
			$reach ? '<p class="fsx-pub__reach">' . esc_html( $reach ) . '</p>' : '',
			$tag
		);
	}
	return '<div ' . fsx_wrap() . '><ul class="fsx-pubs" role="list">' . $html . '</ul></div>';
}

/**
 * Block: cover of the current publication.
 *
 * @param array    $attributes Attributes.
 * @param string   $content    Content.
 * @param WP_Block $block      Block.
 */
function fsx_render_cover( $attributes, $content, $block ) {
	$id = fsx_block_publication( $block );
	return $id ? '<figure ' . fsx_wrap( 'fsx-cover' ) . '>' . fsx_cover_image( $id, 'eager' ) . '</figure>' : fsx_editor_hint( __( 'Publication cover', 'farsightx-core' ) );
}

/**
 * Block: advertising details of the current publication.
 *
 * @param array    $attributes Attributes.
 * @param string   $content    Content.
 * @param WP_Block $block      Block.
 */
function fsx_render_facts( $attributes, $content, $block ) {
	$id = fsx_block_publication( $block );
	if ( ! $id ) {
		return fsx_editor_hint( __( 'Publication advertising details', 'farsightx-core' ) );
	}
	$rows = '';
	foreach ( fsx_fields() as $key => $field ) {
		$value = get_post_meta( $id, $key, true );
		if ( ! $value ) {
			continue;
		}
		$shown = 'fsx_url' === $key
			? sprintf( '<a href="%s">%s</a>', esc_url( $value ), esc_html( preg_replace( '#^https?://(www\.)?|/$#', '', $value ) ) )
			: esc_html( $value );
		$rows .= '<div><dt>' . esc_html( $field[0] ) . '</dt><dd>' . $shown . '</dd></div>';
	}
	return sprintf(
		'<div %s>%s<p class="fsx-facts__cta"><a class="wp-element-button" href="%s">%s</a></p></div>',
		fsx_wrap(),
		$rows ? '<dl class="fsx-facts">' . $rows . '</dl>' : '',
		esc_url( add_query_arg( 'interested_in', $id, home_url( '/advertise/' ) ) . '#enquiry' ),
		/* translators: %s: publication name. */
		esc_html( sprintf( __( 'Advertise in %s', 'farsightx-core' ), get_the_title( $id ) ) )
	);
}

/** Block: the layered horizon behind the home page heading. The theme's stylesheet draws it. */
function fsx_render_horizon() {
	return '<div ' . fsx_wrap( 'fsx-horizon' ) . ' aria-hidden="true"><div class="fsx-scene"><div class="fsx-scene__far"></div><div class="fsx-scene__beacon"></div><div class="fsx-scene__near"></div></div></div>';
}
