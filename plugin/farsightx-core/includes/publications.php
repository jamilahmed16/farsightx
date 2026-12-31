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
		'fsx_niche'    => array( __( 'Subject line', 'farsightx-core' ), __( 'Shown under the name. For example: Gear, training, performance.', 'farsightx-core' ) ),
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
	printf(
		'<p><label for="fsx_accent"><strong>%s</strong></label><br><input type="color" id="fsx_accent" name="fsx_accent" value="%s"></p>',
		esc_html__( 'Accent color', 'farsightx-core' ),
		esc_attr( fsx_accent( $post->ID ) )
	);
	printf(
		'<p><label><input type="checkbox" name="fsx_soon" value="1" %s> <strong>%s</strong></label><br><span class="description">%s</span></p>',
		checked( fsx_is_soon( $post->ID ), true, false ),
		esc_html__( 'Launching soon', 'farsightx-core' ),
		esc_html__( 'Lists it apart from live publications, marked as launching soon. Untick on launch day.', 'farsightx-core' )
	);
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
		if ( ! isset( $_POST['fsx_details_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['fsx_details_nonce'] ), 'fsx_details' ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		foreach ( array_keys( fsx_fields() ) as $key ) {
			$raw   = isset( $_POST[ $key ] ) ? wp_unslash( $_POST[ $key ] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- sanitized on the next line.
			$value = 'fsx_url' === $key ? esc_url_raw( $raw, array( 'http', 'https' ) ) : sanitize_text_field( $raw );
			update_post_meta( $post_id, $key, $value );
		}
		update_post_meta( $post_id, 'fsx_soon', empty( $_POST['fsx_soon'] ) ? '' : '1' );
		$accent = isset( $_POST['fsx_accent'] ) ? sanitize_hex_color( wp_unslash( $_POST['fsx_accent'] ) ) : '';
		update_post_meta( $post_id, 'fsx_accent', $accent ? $accent : FSX_GOLD );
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
 * Whether a publication is announced but not live yet.
 *
 * @param int $post_id Publication.
 * @return bool
 */
function fsx_is_soon( $post_id ) {
	return (bool) get_post_meta( $post_id, 'fsx_soon', true );
}

/**
 * The publication's one accent color.
 *
 * @param int $post_id Publication.
 * @return string Hex color.
 */
function fsx_accent( $post_id ) {
	$accent = sanitize_hex_color( (string) get_post_meta( $post_id, 'fsx_accent', true ) );
	return $accent ? $accent : FSX_GOLD;
}

/**
 * Black or white, whichever reads better on a color (WCAG contrast).
 *
 * @param string $hex Color.
 * @return string
 */
function fsx_text_on( $hex ) {
	$hex = ltrim( $hex, '#' );
	if ( 3 === strlen( $hex ) ) {
		$hex = $hex[0] . $hex[0] . $hex[1] . $hex[1] . $hex[2] . $hex[2];
	}
	$light = 0;
	foreach ( array( 0.2126, 0.7152, 0.0722 ) as $i => $weight ) {
		$c      = hexdec( substr( $hex, $i * 2, 2 ) ) / 255;
		$light += $weight * ( $c <= 0.03928 ? $c / 12.92 : pow( ( $c + 0.055 ) / 1.055, 2.4 ) );
	}
	return $light > 0.179 ? '#0a0a0a' : '#ffffff';
}

/** The network line every masthead carries. */
function fsx_byline() {
	return '<p class="fsx-byline">A <span>FarSightX</span> Publication</p>';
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

/**
 * One publication in a list.
 *
 * @param WP_Post $item Publication.
 * @param string  $tag  Heading tag.
 * @return string
 */
function fsx_card( $item, $tag ) {
	$niche = get_post_meta( $item->ID, 'fsx_niche', true );
	return sprintf(
		'<li class="fsx-pub" style="--accent:%1$s">%2$s<%3$s class="fsx-pub__title"><a href="%4$s">%5$s</a></%3$s>%6$s%7$s</li>',
		esc_attr( fsx_accent( $item->ID ) ),
		fsx_byline(),
		$tag,
		esc_url( get_permalink( $item ) ),
		esc_html( get_the_title( $item ) ),
		$niche ? '<p class="fsx-pub__niche">' . esc_html( $niche ) . '</p>' : '',
		$item->post_excerpt ? '<p class="fsx-pub__text">' . esc_html( $item->post_excerpt ) . '</p>' : ''
	);
}

/** Block: all publications, live ones first, then those launching soon. */
function fsx_render_publications() {
	$items = fsx_get_publications();
	if ( ! $items ) {
		return fsx_editor_hint( __( 'Your publications will appear here once you publish them under Publications in wp-admin. Visitors do not see this message.', 'farsightx-core' ) );
	}
	$level = is_front_page() ? 3 : 2; // Under a section heading on the front page, directly under the title elsewhere.
	$live  = '';
	$soon  = '';
	foreach ( $items as $item ) {
		if ( fsx_is_soon( $item->ID ) ) {
			$soon .= fsx_card( $item, 'h' . ( $level + 1 ) );
		} else {
			$live .= fsx_card( $item, 'h' . $level );
		}
	}
	return '<div ' . fsx_wrap() . '>'
		. ( $live ? '<ul class="fsx-pubs" role="list">' . $live . '</ul>' : '' )
		. ( $soon ? sprintf( '<h%1$d class="fsx-soon-title">%2$s</h%1$d><ul class="fsx-pubs fsx-pubs--soon" role="list">%3$s</ul>', $level, esc_html__( 'Launching soon', 'farsightx-core' ), $soon ) : '' )
		. '</div>';
}

/**
 * Block: masthead of the current publication, including the page's main heading.
 *
 * @param array    $attributes Attributes.
 * @param string   $content    Content.
 * @param WP_Block $block      Block.
 */
function fsx_render_masthead( $attributes, $content, $block ) {
	$id = fsx_block_publication( $block );
	if ( ! $id ) {
		return fsx_editor_hint( __( 'Publication masthead', 'farsightx-core' ) );
	}
	$niche = get_post_meta( $id, 'fsx_niche', true );
	return sprintf(
		'<div %s>%s<h1>%s</h1>%s</div>',
		get_block_wrapper_attributes(
			array(
				'class' => 'fsx-masthead has-global-padding',
				'style' => '--accent:' . fsx_accent( $id ),
			)
		),
		fsx_byline(),
		esc_html( get_the_title( $id ) ),
		$niche ? '<p class="fsx-pub__niche">' . esc_html( $niche ) . '</p>' : ''
	);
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
	$accent = fsx_accent( $id );
	$soon   = fsx_is_soon( $id );
	$rows   = $soon ? '<div><dt>' . esc_html__( 'Status', 'farsightx-core' ) . '</dt><dd>' . esc_html__( 'Launching soon', 'farsightx-core' ) . '</dd></div>' : '';
	foreach ( fsx_fields() as $key => $field ) {
		$value = get_post_meta( $id, $key, true );
		if ( ! $value || 'fsx_niche' === $key ) {
			continue;
		}
		$shown = 'fsx_url' === $key
			? sprintf( '<a href="%s">%s</a>', esc_url( $value ), esc_html( preg_replace( '#^https?://(www\.)?|/$#', '', $value ) ) )
			: esc_html( $value );
		$rows .= '<div><dt>' . esc_html( $field[0] ) . '</dt><dd>' . $shown . '</dd></div>';
	}
	return sprintf(
		'<div %s>%s<p class="fsx-facts__cta"><a class="wp-element-button" style="background:%s;color:%s" href="%s">%s</a></p></div>',
		fsx_wrap(),
		$rows ? '<dl class="fsx-facts">' . $rows . '</dl>' : '',
		esc_attr( $accent ),
		esc_attr( fsx_text_on( $accent ) ),
		esc_url( add_query_arg( 'interested_in', $id, home_url( '/advertise/' ) ) . '#enquiry' ),
		/* translators: %s: publication name. */
		esc_html( sprintf( $soon ? __( 'Ask about %s', 'farsightx-core' ) : __( 'Advertise in %s', 'farsightx-core' ), get_the_title( $id ) ) )
	);
}

/** Block: the layered horizon behind the home page heading. The theme's stylesheet draws it. */
function fsx_render_horizon() {
	return '<div ' . fsx_wrap( 'fsx-horizon' ) . ' aria-hidden="true"><div class="fsx-scene"><div class="fsx-scene__far"></div><div class="fsx-scene__near"></div></div></div>';
}
