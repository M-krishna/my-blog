+++
title = "Recreating fire from Doom (kind of)"
date = 2026-11-14
draft = true

[taxonomies]
tags = ["graphics", "doom", "algorithm"]
+++

Few days back I was doom-scrolling instagram and come across an interesting thing and as a programmer it sparked my curiosity to know more about. It was about "how fire was programmed in early Doom games". I wanted to understand how it works and tried programming it myself and I was able to build it. I'm not a graphics programmer nor I've fiddled around with graphics programming before except for a fact that I've once programmed a "Bouncing ball" game in C. This post is about the technical details of building Doom fire algorithm (kind of) from scratch.

# What is a fire?
When you think of fire, you get a visual of something burning, bright in colour with smoke coming out it. If you zoom in a bit and look at the colour of the fire, you can see different colours in it. You can see white, mostly at the bottom where the heat is very intense. You can see a little bit of Yellow on top of White where the intensity of the heat is little less. On top of that you can see Red where the intensity of the heat is even less and on top of it you can see a little bit of orange.

The intensity of the heat is very high at the bottom because that's where the heat source is. As it goes up, the intensity reduces because it moves away from the heat source. You can think of White colour when the intensity of the heat is high and you can think of the colour Black where there is no heat at all. All these other colours are sandwitched in the middle.

# How to think about programming fire?
How can we programatically reconstruct fire? And I'm not talking about reconstructing fire in a 3D space. We will be building our fire simulation in a 2D space. A 2D space contains *x* and *y*, which we can combine together as coordinates `(x, y)` to draw on the 2D surface.

But how can we think about drawing a fire? You can imagine a 2D plane as a grid of cells next to each other. For example, lets take a 5x5 grid. It would look like this:
```
+-----+-----+-----+-----+-----+
|     |     |     |     |     |
+-----+-----+-----+-----+-----+
|     |     |     |     |     |
+-----+-----+-----+-----+-----+
|     |     |     |     |     |
+-----+-----+-----+-----+-----+
|     |     |     |     |     |
+-----+-----+-----+-----+-----+
|     |     |     |     |     |
+-----+-----+-----+-----+-----+
```
This is a grid with `25` cells (5x5). To build our fire, we will be manipulating the values (which we will add later btw) inside the cells. This is the first step to think about programming fire.

Let's just program this grid before we move forward.
```javascript
function createGrid() {
    const row = 5; const col = 5;
    return new Array(row).fill(null).map(() => {
        return new Array(col).fill(0);
    });
}
```
Calling this function would return a *grid* which look like this:
```
[
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0]
]
```

# Creating a heat source
As we know the intensity of the heat is very high at the bottom and as it goes up it cools down. Hence we should take the bottom row of the grid as the heat source.

But how can we define a heat source? All we know so far is about the intensity of the heat. The higher the intensity, the brighter the colour. We can define the intensity of the heat using numbers. Specifically numbers ranging from `0-255`. We will see in the upcoming section on why we particularly choose that range. Here, `0` means low intensity (or no fire) and `255` means high intensity (too hot!). Since we know heat is highly intense at the bottom because of the heat source, we can fill the bottom row of our with `255` representing an intense heat source.

Let's update our grid by putting our heat source:
```javascript
function initializeHeatSource(grid) {
    const localGrid = structuredClone(grid);

    for (let row = 0; row < localGrid.length; row++) {
        for (let col = 0; col < localGrid[row].length; col++) {
            if (row === localGrid.length - 1) {
                localGrid[row][col] = 255;
            }
        }
    }

    return localGrid;
}
```
There are a few things to unpack here.

First thing you notice here is the variable `localGrid` and its using a javascript function called `structuredClone` which creates a brand new copy (*deep copy*) of our grid. Why am I doing it like this, you may ask. I wanted to do this in a *functional way*. In functional programming you don't modify the value an argument directly. Instead, you use it to create a entirely new copy and modify that. Hence I have created this function which takes in the `grid`, makes a copy of the grid, sets the value of the last to `255` and finally returns the new grid.

The new grid would look like this:
```
[
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0],
    [255, 255, 255, 255, 255]
]
```
So, if we combine our grid creation function and initiate heat source function, it would look like this:
```javascript
function main() {
    const grid = createGrid();
    const newGrid = initializeHeatSource(grid);
}
```

# Propagating the heat upwards
We know heat travels upwards from the heat source. As heat travels upwards, it slowly losses its intensity. The further away from the heat source, the less intense it is. To programmatically recreate this, we have to update our grid from bottom to top. But what exactly are we going to update? How are we going to calculate the heat value? So far, all we have is the heat source at the bottom of the grid.

If you think about it, we have to update each cell with a value that represents some heat. If we take *row 4* for example, which is closer to the heat source.
```
[0, 0, 0, 0, 0]                 <- Row 4
[255, 255, 255, 255, 255]       <- Row 5
```
We have to update each value in *row 4* with a new heat value, which we will calculate from the heat source (*row 5*). There are few options to calculate the new heat value of a cell. The one we are going to look at is the simplest one.

To calculate the heat value of a particular cell, we have to consider 3 things. Lets take an example by looking at a cell.
```
    |
    v
[0, 0, 0, 0, 0]                 <- Row 4
[255, 255, 255, 255, 255]       <- Row 5
```
We take the second cell as an example and look at 3 things to calculate the heat for that cell.
1. Heat value at bottom left of the cell.
2. Heat value at bottom of the cell.
3. Heat value at bottom right of the cell.
```
               |
               v
        [0,    0,   0,   0,   0]        <- Row 4
        [255, 255, 255, 255, 255]       <- Row 5
        /      |     \
bottom left  bottom  bottom right
```
For cell 2,
* Bottom left = 255
* Bottom = 255
* Bottom right = 255

Once we got the 3 values, we are going to get the average.
```
average = (bottom left + bottom + bottom right) / 3
average = (255 + 255 + 255) / 3
average = 255
```
For cell 2, the heat value is 255.

But, there are couple of edge cases with this calculation. If we look at *cell 1* and *cell 5* specifically, what is the *bottom-left* value for *cell 1* and what is the *bottom-right* value for *cell 5*? There is nothing on the left side of cell 1 and there is nothing on the right side of cell 5.

We can make an assumption that, for *cell 1*, the *bottom-left* value will be `0` and for *cell 5*, the *bottom-right* value will be `0`. With this assumption, lets try to calculate the heat value for *cell 1* and *cell 5*.

For cell 1,
* Bottom left = 0
* Bottom = 255
* Bottom right = 255

Hence, `average = 170` for cell 1.

For cell 5,
* Bottom left = 255
* Bottom = 255
* Bottom right = 0

Hence, `average = 170` for cell 5.

With this rule in place, if we apply this for each and every cell from bottom to top, we will have heat value for each individual cell. Let's program it and look at the output:
```javascript
const grid = createGrid();
const newGrid = initializeHeatSource(grid);

function propagateHeat() {
    // For 5x5 grid
    // We have to go from bottom to top
    // The last row is the heat source, hence we have to start from the row above it.
    const startFrom = newGrid.length - 2;
    for (let row = startFrom; row >= 0; row--) {
        for (let col = 0; col < newGrid[row].length; col++) {
            const bottomLeft = (col !== 0) ? newGrid[row + 1][col - 1] : 0;
            const bottom = newGrid[row + 1][col];
            const bottomRight = (col !== newGrid[row].length - 1) ? newGrid[row + 1][col + 1] : 0;
            const average = Math.floor((bottomLeft + bottom + bottomRight) / 3);

            newGrid[row][col] = average;
        }
    }
} 
```
If we run this code, we would get a grid that looks something like this:
```
[
  [ 109, 188, 216, 188, 109 ],
  [ 122, 207, 235, 207, 122 ],
  [ 141, 226, 255, 226, 141 ],
  [ 170, 255, 255, 255, 170 ],
  [ 255, 255, 255, 255, 255 ]
]
```
As you can see from this grid, as the heat goes upwards, the value decreases which indicates that the intensity of the heat reduces as if moves away from the heat source. No matter how many times you run this code, we will be getting the same grid again and again. We don't want that, we want our flame to be dynamic instead of static. Let's add some cooling to our flame to make it dynamic.

## Cooling down
To make our flame dynamic, lets add some randomness to it. We are going to add a cooling factor which helps reduce the heat value a little bit. Since we are using a `5x5` grid, let take a number between `0` and `5` randomly and subtract it from the average, which would be our final heat value.
```javascript
const cooling = Math.floor(Math.random() * 6);
```
`.random()` gives us value between `0` and `1` and multiplying it by `6` gives us a number between `0` and `5`. Now, we have to calculate our new heat value using the `cooling` variable.
```javascript
const newHeat = Math.max(0, average - cooling);
```
We are subtracting `cooling` from `average`. The reason why we used `.max()` is because we don't want to use any negative values. Everytime you run this code, we get new heat values as the heat propagates upwards.

# Defining colour palette
Now that we have our heat values setup, its time to paint the fire. We will also see why we choose the numbers `0` to `255` to represent the heat values. But first, what are all the colour in a fire? Think about it before proceeding. A fire contain colours like *red, orange, yellow, white and black*. Now try to visualise the fire by putting these colours into picture. Where do you see what colours?

You might see bright white at the bottom of the fire, yellow at the top of white, covering most of the middle parts, red colour on top of yellow and the edges of yellow and finally black because there is no heat. This is a correct visualisation. One thing to notice here is, at the bottom very *white* colour and at the top we have *red* colour. The rest of the colours are in the middle. This tells us that, fire is brighter when its closer to the heat source (because the intensity is too high) and *black* when there is no fire.

## Representing colours
We know the colours involved in a fire. But how do we represent the colours? All we have right now are the heat values and we have to turn those heat values into colours before we can paint our fire.

The first thing that comes to my mind is representing the colours as **RGB** values. Why **RGB**? you may ask. Because RGB can represent any colour we want, its the gold standard. This is how you represent an RGB value: `(R, G, B)`. You have three components, Red, Green and Blue. The values of each components range from `0` to `255`. Here is how you represent colours we are interested in RGB.

* Black = `(0, 0, 0)`
* Red = `(255, 0, 0)`
* Yellow = `(255, 255, 0)`
* White = `(255, 255, 255)`

For example, lets take a random heat value, `100`. How can we calculate the equivalent RGB value for this? Suppose we decide that:
* Heat 0 corresponds to black.
* Heat 85 corresponds to red.
* Heat 170 corresponds to yellow.
* Heat 255 corresponds to white.

What should happen when the heat value is `100`? It should produce a colour somewhere between black and red.