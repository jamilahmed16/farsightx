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
		$version = wp_get_theme()->get( 'Version' );
		wp_enqueue_style( 'farsightx', get_stylesheet_uri(), array(), $version );
		// The 3D hero. Without it, or where a device cannot run it, the image hero shows.
		if ( is_front_page() ) {
			wp_enqueue_style( 'farsightx-hero-3d', get_theme_file_uri( 'assets/hero-3d.css' ), array( 'farsightx' ), $version );
			wp_enqueue_script( 'farsightx-lattice-3d', get_theme_file_uri( 'assets/lattice-3d.js' ), array(), $version, array( 'strategy' => 'defer' ) );
			wp_enqueue_script( 'farsightx-hero-3d', get_theme_file_uri( 'assets/hero-3d.js' ), array( 'farsightx-lattice-3d' ), $version, array( 'strategy' => 'defer' ) );
		}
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
