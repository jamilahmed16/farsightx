<?php
/**
 * One-click starter pages. Runs only when an administrator asks for it, and never overwrites a page.
 *
 * @package farsightx-core
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_notices',
	function () {
		if ( ! current_user_can( 'manage_options' ) || get_option( 'fsx_setup_done' ) || 'farsightx' !== get_template() ) {
			return;
		}
		printf(
			'<div class="notice notice-info"><p><strong>%s</strong> %s</p><p><a class="button button-primary" href="%s">%s</a> <a class="button" href="%s">%s</a></p></div>',
			esc_html__( 'Finish setting up FarSightX.', 'farsightx-core' ),
			esc_html__( 'This creates the Home, Advertise and About pages, sets Home as your front page, and switches to readable page addresses. Existing pages are not changed.', 'farsightx-core' ),
			esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=fsx_setup' ), 'fsx_setup' ) ),
			esc_html__( 'Create the pages', 'farsightx-core' ),
			esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=fsx_setup&skip=1' ), 'fsx_setup' ) ),
			esc_html__( 'No thanks', 'farsightx-core' )
		);
	}
);

add_action(
	'admin_post_fsx_setup',
	function () {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to do this.', 'farsightx-core' ), 403 );
		}
		check_admin_referer( 'fsx_setup' );
		if ( empty( $_GET['skip'] ) ) {
			fsx_create_pages();
		}
		update_option( 'fsx_setup_done', 1 );
		wp_safe_redirect( empty( $_GET['skip'] ) ? admin_url( 'edit.php?post_type=page' ) : admin_url() );
		exit;
	}
);

/** Create the starter pages from the theme's patterns. */
function fsx_create_pages() {
	global $wp_rewrite;
	if ( ! get_option( 'permalink_structure' ) ) {
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
	}
	$pages = array(
		'home'      => __( 'Home', 'farsightx-core' ),
		'advertise' => __( 'Advertise', 'farsightx-core' ),
		'about'     => __( 'About', 'farsightx-core' ),
	);
	foreach ( $pages as $slug => $title ) {
		$pattern = WP_Block_Patterns_Registry::get_instance()->get_registered( "farsightx/$slug" );
		$page    = get_page_by_path( $slug );
		if ( $page || ! $pattern ) {
			$id = $page ? $page->ID : 0;
		} else {
			$id = wp_insert_post(
				wp_slash(
					array(
						'post_type'     => 'page',
						'post_status'   => 'publish',
						'post_name'     => $slug,
						'post_title'    => $title,
						'post_content'  => $pattern['content'],
						'page_template' => 'home' === $slug ? '' : 'landing',
					)
				)
			);
		}
		if ( 'home' === $slug && $id && 'page' !== get_option( 'show_on_front' ) ) {
			update_option( 'show_on_front', 'page' );
			update_option( 'page_on_front', $id );
		}
	}
	flush_rewrite_rules();
}
