<?php
/**
 * Plugin Name: FarSightX Core
 * Description: Publications, their advertising details, and the advertising enquiry form for the FarSightX website.
 * Version: 1.0.0
 * Requires at least: 6.5
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 * Text Domain: farsightx-core
 *
 * @package farsightx-core
 */

defined( 'ABSPATH' ) || exit;

define( 'FSX_VERSION', '1.0.0' );
define( 'FSX_GOLD', '#b98f2a' ); // Accent for publications that have none of their own.

require __DIR__ . '/includes/publications.php';
require __DIR__ . '/includes/enquiries.php';
require __DIR__ . '/includes/setup.php';

add_action(
	'init',
	function () {
		wp_register_script( 'fsx-blocks', plugins_url( 'blocks.js', __FILE__ ), array( 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-server-side-render' ), FSX_VERSION, true );

		$blocks = array(
			'publications'      => 'fsx_render_publications',
			'masthead'          => 'fsx_render_masthead',
			'publication-facts' => 'fsx_render_facts',
			'enquiry-form'      => 'fsx_render_enquiry_form',
			'horizon'           => 'fsx_render_horizon',
		);
		foreach ( $blocks as $name => $callback ) {
			register_block_type(
				'farsightx/' . $name,
				array(
					'api_version'           => 3,
					'editor_script_handles' => array( 'fsx-blocks' ),
					'render_callback'       => $callback,
					'uses_context'          => array( 'postId' ),
					'attributes'            => array( 'align' => array( 'type' => 'string' ) ),
					'supports'              => array(
						'align' => array( 'wide', 'full' ),
						'html'  => false,
					),
				)
			);
		}
	}
);

register_activation_hook(
	__FILE__,
	function () {
		fsx_register_publications();
		flush_rewrite_rules();
	}
);
register_deactivation_hook( __FILE__, 'flush_rewrite_rules' );
