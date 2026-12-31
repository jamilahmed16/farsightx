<?php
/**
 * FarSightX theme setup.
 *
 * @package farsightx
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'after_setup_theme',
	function () {
		add_editor_style( 'style.css' );
	}
);

add_action(
	'wp_enqueue_scripts',
	function () {
		wp_enqueue_style( 'farsightx', get_stylesheet_uri(), array(), wp_get_theme()->get( 'Version' ) );
	}
);

// The hero artwork is a CSS background, so tell the browser about it early.
add_action(
	'wp_head',
	function () {
		if ( is_front_page() ) {
			printf( '<link rel="preload" as="image" type="image/webp" href="%s" fetchpriority="high">' . "\n", esc_url( get_theme_file_uri( 'assets/images/hero-far.webp' ) ) );
		}
	},
	2
);

// The FX mark, until a site icon is chosen under Settings > General.
add_action(
	'wp_head',
	function () {
		if ( ! has_site_icon() ) {
			printf( '<link rel="icon" type="image/svg+xml" href="%s">' . "
", esc_url( get_theme_file_uri( 'assets/images/icon.svg' ) ) );
		}
	}
);

add_action(
	'init',
	function () {
		register_block_pattern_category( 'farsightx', array( 'label' => __( 'FarSightX', 'farsightx' ) ) );
	}
);
