import { CupLabel } from "./Brand";

// Coordinates are percentages of the original, untilted photo.
// Each cup has its own center line and cream footprint under the dome.
const cups = [
  [53.6, 19, 31],
  [49.9, 19.2, 31],
  [46.6, 19.6, 30],
  [53.4, 19.3, 30],
  [49.9, 19.1, 31],
  [46.5, 19.4, 30],
];
const snacks = [
  {
    dip: [73.7, 33.6, 32],
    dust: [
      [23, 43],
      [34, 36],
      [49, 31],
      [51, 52],
      [25, 58],
      [43, 60],
      [67, 61],
      [55, 72],
      [34, 69],
      [59, 45],
      [44, 40],
      [72, 52],
    ],
  },
  {
    dip: [71.1, 33.6, 32],
    dust: [
      [26, 39],
      [43, 32],
      [50, 25],
      [18, 53],
      [34, 56],
      [49, 52],
      [65, 54],
      [76, 57],
      [49, 72],
      [29, 69],
      [57, 65],
      [38, 47],
    ],
  },
  {
    dip: [71.4, 33.7, 32],
    dust: [
      [24, 44],
      [36, 32],
      [51, 30],
      [46, 46],
      [55, 55],
      [29, 61],
      [38, 76],
      [52, 71],
      [70, 67],
      [77, 55],
      [55, 42],
      [20, 55],
    ],
  },
];
const mains = [
  {
    egg: [34, 61, 35, -18],
    chili: [
      [24, 42],
      [68, 59],
      [52, 78],
      [57, 66],
      [38, 80],
      [76, 51],
      [17, 58],
      [72, 69],
    ],
  },
  {
    egg: [64, 62, 36, 12],
    chili: [
      [30, 48],
      [48, 42],
      [41, 65],
      [22, 55],
      [36, 57],
      [58, 39],
      [25, 40],
      [45, 53],
    ],
  },
  {
    chili: [
      [32, 43],
      [65, 61],
      [43, 69],
      [67, 42],
      [51, 54],
      [25, 58],
      [54, 32],
      [54, 75],
    ],
  },
];
const brownie = {
  scatter: [
    [30, 39],
    [36, 29],
    [43, 22],
    [51, 27],
    [61, 32],
    [71, 33],
    [64, 46],
    [54, 51],
    [39, 46],
    [47, 38],
  ],
  withIceCream: [
    [30, 40],
    [35, 46],
    [43, 48],
    [60, 52],
    [65, 46],
    [70, 36],
    [75, 31],
    [45, 20],
    [54, 15],
    [60, 25],
  ],
};
const milkFilters = {
  Oat: "sepia(.25) saturate(1.12)",
  Almond: "sepia(.13) brightness(1.09)",
};

function layers(i, o) {
  const pieces = [];
  function add(asset, x, y, w, angle = 0, opacity = 1) {
    pieces.push({ asset, x, y, w, angle, opacity });
  }
  if (i < 6) {
    const [c, top, width] = cups[i];
    // Leave the logo, rim and glass reflections uncovered.
    if (o.Es !== "Tanpa") {
      add(11, c + 11.5, 37, 11, 13, 0.56);
      if (o.Es === "Normal") {
        add(11, c - 12, 39, 10, -18, 0.53);
        add(11, c + 2, 36, 8, 35, 0.42);
      }
    }
    if (o.Ekstra === "Boba") {
      const rows = [
        [-10.9, -6.4, -2, 2.6, 7, 11.1],
        [-11.9, -7.8, -3.7, 0.8, 5.3, 9.7],
        [-10, -5.6, -1.3, 3.3, 7.5, 11.7],
        [-6.8, -2.7, 5.6],
      ];
      rows.forEach((row, r) =>
        row.forEach((x, j) => {
          const y = 89.7 - r * 3.7 - 0.013 * x * x + 0.35 * Math.sin(j * 4 + r);
          add(
            1,
            c + x,
            y,
            6.6 + 0.65 * Math.cos(j * 2 + r),
            0,
            0.88 - r * 0.055,
          );
        }),
      );
    }
    if (o.Ekstra === "Krim") add(0, c, top, width, 0, 0.94);
  } else if (i < 9) {
    const { dip, dust } = snacks[i - 6];
    if (o.Bumbu !== "Original") {
      dust.forEach(([x, y], j) =>
        add(o.Bumbu === "BBQ" ? 12 : 13, x, y, 5 + (j % 4), j * 47, 0.7),
      );
    }
    add({ Tomat: 8, Sambal: 9, Mayo: 10 }[o.Saus], ...dip);
  } else if (i < 12) {
    const { egg, chili } = mains[i - 9];
    if (o.Ekstra === "Telur tambahan" && egg) add(3, ...egg);
    chili
      .slice(0, { "Tidak pedas": 0, Sedang: 3, Pedas: 8 }[o.Pedas])
      .forEach(([x, y], j) => add(5, x, y, 6.3 + (j % 3), j * 54));
  } else if (i === 12) {
    const { scatter, withIceCream } = brownie;
    const iceCream = o.Tambahan === "Es krim vanila";
    if (o.Topping !== "Standar") {
      const points = iceCream && withIceCream ? withIceCream : scatter;
      points.forEach(([x, y], j) =>
        add(o.Topping === "Almond" ? 4 : 7, x, y, 7 + (j % 3), j * 63),
      );
    }
  }
  return pieces;
}

function Ingredient({ piece, index, animate }) {
  const { asset, x, y, w, angle, opacity } = piece;
  return (
    <span
      className="ingredient"
      data-asset={asset}
      style={{ left: x + "%", top: y + "%", width: w + "%", opacity }}
    >
      <img
        className={animate ? "ingredientEntrance" : undefined}
        draggable={false}
        alt=""
        decoding="async"
        loading={animate ? "eager" : "lazy"}
        src={"/add" + asset + ".webp"}
        style={{
          rotate: angle + "deg",
          "--ingredient-entry": asset === 1 ? "-170%" : "-26%",
          animationDelay: Math.min(index, 12) * 18 + "ms",
        }}
      />
    </span>
  );
}

const plated = { 13: "cheesecake", 14: "waffle" };
function platePhoto(i, index) {
  return "/" + plated[i] + index + ".webp";
}
export function basePhoto(i) {
  if (plated[i]) return platePhoto(i, 0);
  return i === 12 ? "/brownies.webp" : (i < 6 ? "/cup" : "/dish") + i + ".webp";
}

export function ProductImage({ src, mini, priority, loading, ...props }) {
  const plate = /^\/dish(9|10|11)\.webp$/.exec(src)?.[1];
  return (
    <picture className="productImage" data-plate={plate}>
      {!mini && (
        <source media="(max-width: 700px)" srcSet={"/menu-360" + src} />
      )}
      <img
        {...props}
        alt=""
        width="512"
        height="512"
        draggable={false}
        decoding="async"
        loading={loading ?? (mini ? "lazy" : "eager")}
        fetchPriority={priority ? "high" : undefined}
        src={mini ? "/menu-120" + src : src}
      />
    </picture>
  );
}

export function Serving({ i, options, name, mini = false }) {
  const plateIndex =
    (options.Tambahan === "Es krim vanila" ? 3 : 0) +
    (options.Topping === "Cokelat" ? 1 : options.Topping === "Almond" ? 2 : 0);
  const variant =
    i === 12 ? "/dish12.webp" : i === 11 ? "/parmesan.webp" : null;
  const selected =
    i === 12
      ? options.Tambahan === "Es krim vanila"
      : options.Ekstra === "Keju ekstra";
  const photo = plated[i] ? platePhoto(i, plateIndex) : basePhoto(i);
  const scale =
    options.Ukuran === "S"
      ? 0.86
      : options.Ukuran === "L"
        ? 1.06
        : options.Porsi === "Besar"
          ? 1.09
          : 1;
  const cup = i < 6;
  const filter = cup
    ? [
        milkFilters[options.Susu] || "",
        { "0%": "saturate(.86)", "50%": "saturate(.94)", "100%": "" }[
          options.Gula
        ],
      ]
        .join(" ")
        .trim()
    : undefined;
  return (
    <div
      className={mini ? "miniServing" : "photo serving"}
      role="img"
      aria-label={
        name +
        " · " +
        Object.entries(options)
          .map(([k, v]) => k + " " + v)
          .join(", ")
      }
    >
      <div className="composition" style={{ scale }}>
        <ProductImage
          className="baseFood"
          style={{ filter }}
          src={photo}
          mini={mini}
          priority={!mini}
        />
        <CupLabel i={i} />
        {variant && selected && (
          <ProductImage className="dishVariant" src={variant} mini={mini} />
        )}
        {layers(i, options).map((piece, j) => (
          <Ingredient
            key={[i, piece.asset, piece.x, piece.y].join("-")}
            index={j}
            animate={!mini}
            piece={piece}
          />
        ))}
      </div>
    </div>
  );
}
