<?php
/**
 * Title: Header
 * Slug: farsightx/header
 * Categories: farsightx
 * Inserter: no
 */
?>
<!-- wp:group {"className":"fsx-header","layout":{"type":"constrained"}} -->
<div class="wp-block-group fsx-header"><!-- wp:group {"align":"wide","layout":{"type":"flex","justifyContent":"space-between","flexWrap":"nowrap"}} -->
<div class="wp-block-group alignwide"><!-- wp:site-title {"level":0} /-->

<!-- wp:navigation {"overlayMenu":"mobile","overlayBackgroundColor":"night","overlayTextColor":"mist","style":{"spacing":{"blockGap":"2rem"}},"layout":{"type":"flex","justifyContent":"right"}} -->
<!-- wp:navigation-link {"label":"Publications","url":"<?php echo esc_url( home_url( '/publications/' ) ); ?>","kind":"custom"} /-->
<!-- wp:navigation-link {"label":"About","url":"<?php echo esc_url( home_url( '/about/' ) ); ?>","kind":"custom"} /-->
<!-- wp:navigation-link {"label":"Advertise","url":"<?php echo esc_url( home_url( '/advertise/' ) ); ?>","kind":"custom","className":"fsx-nav-cta"} /-->
<!-- /wp:navigation --></div>
<!-- /wp:group --></div>
<!-- /wp:group -->
