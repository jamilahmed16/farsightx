<?php
/**
 * Title: Footer
 * Slug: farsightx/footer
 * Categories: farsightx
 * Inserter: no
 */
?>
<!-- wp:group {"className":"fsx-footer","style":{"spacing":{"padding":{"top":"var:preset|spacing|60","bottom":"var:preset|spacing|40"}}},"layout":{"type":"constrained"}} -->
<div class="wp-block-group fsx-footer" style="padding-top:var(--wp--preset--spacing--60);padding-bottom:var(--wp--preset--spacing--40)"><!-- wp:group {"align":"wide","layout":{"type":"flex","justifyContent":"space-between","verticalAlignment":"top"}} -->
<div class="wp-block-group alignwide"><!-- wp:html -->
<a class="fsx-logo" href="<?php echo esc_url( home_url( '/' ) ); ?>"><img src="<?php echo esc_url( get_theme_file_uri( 'assets/images/logo.svg' ) ); ?>" alt="FarSightX home" width="165" height="22"></a>
<!-- /wp:html -->

<!-- wp:paragraph -->
<p><a href="<?php echo esc_url( home_url( '/publications/' ) ); ?>">Publications</a> &nbsp; <a href="<?php echo esc_url( home_url( '/advertise/' ) ); ?>">Advertise</a> &nbsp; <a href="<?php echo esc_url( home_url( '/about/' ) ); ?>">About</a></p>
<!-- /wp:paragraph --></div>
<!-- /wp:group -->

<!-- wp:paragraph {"className":"alignwide","textColor":"muted","fontSize":"small"} -->
<p class="alignwide has-muted-color has-text-color has-small-font-size">© <?php echo esc_html( wp_date( 'Y' ) ); ?> Ranks On Fire LLC. FarSightX Media Group is operated by Ranks On Fire LLC, Wyoming, USA.</p>
<!-- /wp:paragraph --></div>
<!-- /wp:group -->
