<?php

$menu = [
    ['Matcha Ritual', 35000, 'Matcha dengan susu dingin dan lapisan krim yang ringan.'],
    ['Caramel Cloud', 33000, 'Espresso dengan karamel panggang dan busa susu.'],
    ['Strawberry Crush', 32000, 'Stroberi segar, krim vanila, dan susu yang diblender lembut.'],
    ['Tropical Escape', 30000, 'Mangga manis dengan potongan buah dan krim vanila.'],
    ['Berry Dream', 34000, 'Blueberry dengan sentuhan lavender dan krim.'],
    ['Midnight Mocha', 34000, 'Espresso, cokelat pekat, dan taburan serutan cokelat.'],
    ['French Fries', 18000, 'Kentang goreng renyah bertabur peterseli dengan saus pilihan.'],
    ['Chicken Popcorn', 24000, 'Potongan ayam berbalut tepung renyah dengan saus cocol.'],
    ['Onion Rings', 20000, 'Irisan bawang bombai goreng yang gurih dan manis.'],
    ['Nasi Goreng', 35000, 'Nasi goreng ayam dengan telur mata sapi, mentimun, dan kerupuk.'],
    ['Chicken Katsu', 38000, 'Ayam katsu berbalut panko, nasi hangat, saus katsu, dan salad.'],
    ['Spaghetti Bolognese', 42000, 'Spaghetti saus tomat dan daging sapi dengan parutan keju.'],
    ['Brownies Cokelat', 29000, 'Brownies cokelat hangat dengan lapisan atas tipis dan renyah. Tambahkan es krim vanila jika suka.'],
    ['Blueberry Cheesecake', 33000, 'Cheesecake lembut dengan selai blueberry dan dasar biskuit.'],
    ['Strawberry Waffle', 31000, 'Waffle Belgia dengan irisan stroberi dan krim kocok.'],
];
$choices = [
    'Ukuran' => ['S' => 0, 'M' => 4000, 'L' => 8000],
    'Susu' => ['Full cream' => 0, 'Oat' => 6000, 'Almond' => 7000],
    'Es' => ['Normal' => 0, 'Sedikit' => 0, 'Tanpa' => 0],
    'Gula' => ['0%' => 0, '50%' => 0, '100%' => 0],
    'Ekstra' => ['Tanpa' => 0, 'Krim' => 3000, 'Boba' => 5000],
];
$snack = ['Porsi' => ['Reguler' => 0, 'Besar' => 9000], 'Saus' => ['Tomat' => 0, 'Sambal' => 0, 'Mayo' => 2000], 'Bumbu' => ['Original' => 0, 'BBQ' => 2000, 'Keju' => 3000]];
$main = ['Porsi' => ['Reguler' => 0, 'Besar' => 12000], 'Pedas' => ['Tidak pedas' => 0, 'Sedang' => 0, 'Pedas' => 0]];
$dessert = ['Topping' => ['Standar' => 0, 'Cokelat' => 4000, 'Almond' => 6000], 'Tambahan' => ['Tanpa' => 0, 'Es krim vanila' => 8000]];
$groups = ['Coffee' => [1, 5], 'Non-Coffee' => [0, 2, 3, 4], 'Snack' => [6, 7, 8], 'Makanan Berat' => [9, 10, 11], 'Dessert' => [12, 13, 14]];
$custom = array_fill(0, 6, $choices);
foreach ($groups['Snack'] as $id) {
    $custom[$id] = $snack;
}
foreach ($groups['Makanan Berat'] as $id) {
    $custom[$id] = $main + ['Ekstra' => $id === 11 ? ['Tanpa' => 0, 'Keju ekstra' => 6000] : ['Tanpa' => 0, 'Telur tambahan' => 5000]];
}
foreach ($groups['Dessert'] as $id) {
    $custom[$id] = $dessert;
}

return compact('menu', 'custom', 'groups');
