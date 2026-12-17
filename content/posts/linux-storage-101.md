+++
title = "Understanding Linux storage through loop devices"
date = 2026-12-10
template = "post.html"
draft = true
+++

I've been using iximiuz labs for the past few weeks and currently going thorugh **Linux storage 101: Drives, Partitions and Mounts** skills paths. As part of that I've learned quite a few things which I'll be explaining in this blog post. This is my Linux learning journey to master it.

I didn't know about Drives, Partitions or Mounts before. All I know was *file tree* and how everything is a file in Linux.

# What's the challenge?
To put it briefly, the challenge was to find an unmounted drive, mount it, and find a flag. It was CTF (Capture the flag) kind of a challenge. The commands that we are going to look at are `lsblk`, `blkid`, `file`, `losetup`, `mkfs`, `mount`, `umount`

# What's a drive?
Before we find the unmounted drive, we want to understand what is *drive* in the first place. Let's try to understand *why computers need storage*.

## Why do computers need storage?
Imagine you have a computer with CPU and RAM.

The CPU executes instructions. RAM holds the data and instructions that the CPU is currently working with. But there's a problem.

> **What happens when you turn off the computer?**

RAM is volatile memory. It needs continuous power to retain its contents. When power is removed, its contents are lost. So, where do we store things we want to keep?

For example:
* Your operating system
* Applications
* Photos and videos.
* Documents.
* Source code.
* Databases.

We need a mechanism to store information persistently, even when the computer is powered off. That's where storage devices come in. Now let's see what a drive is.

### Types of drives
A drive is a storage device that a computer can use to store and retrieve data. Few types are:
* SSD (Solid State Drive).
* HDD (Hard Disk Drive).
* USB flash drive.
* NVMe SSD (High speed storage connected through PCIe).

All these devices have one purpose: **retain data and make it available when requested.**

### How does a computer communicate with a drive?
Let's use an analogy.

Imagine a Library.
* The library is your storage device.
* Bookshelves are storage locations.
* Books contain information.
* The librarian helps you retrieve the information you request.

A computer needs a way to request specific data from a storage device. One fundamental abstraction used for this is called a **block device**.

Instead of thinking about the disk as a collection of files, the operating system can think of it as a large sequence of numbered blocks. For example, imagine a tiny storage device:

(**A hypothetical storage device (each block contains 512 bytes)**)
```text
+-----------+-----------+-----------+-----------+
|     0     |     1     |     2     |     3     |
|   Block   |   Block   |   Block   |   Block   |
+-----------+-----------+-----------+-----------+
|     4     |     5     |     6     |     7     |
|   Block   |   Block   |   Block   |   Block   |
+-----------+-----------+-----------+-----------+
|     8     |     9     |    10     |    11     |
|   Block   |   Block   |   Block   |   Block   |
+-----------+-----------+-----------+-----------+
|    12     |    13     |    14     |    15     |
|   Block   |   Block   |   Block   |   Block   |
+-----------+-----------+-----------+-----------+

16 blocks x 512 bytes = 8,192 bytes (8 KiB).
```
Every block has an address (or logical block number).

The computer can request:
* Read block 0
* Read block 5.
* Write data to block 10.

This is a fundamental idea behind block storage.

In modern storage devices, the operating system generally communicates using logical block addresses (LBAs). The device controller handles the physical details of where data is stored.

**IMPORTANT:** A block device doesn't inherently understand files, directories or filenames. It provides access to blocks of data.

### What happens when you save a file?
Suppose you create a file:
```text
hello.txt
```
And write:
```text
Hello world
```
How does a computer know where to store this text?

The storage device itself doesn't automatically understand that you want a file called `hello.txt`.

We need another layer of software that organizes raw storage into meaningful structures. That layer is called a **filesystem**.

A filesystem manages:
* File system and directories.
* File metadata.
* Where file contents are stored.
* Which storage blocks are available.
* How to retrieve a file later.

For example, **ext4** (type of filesystem) commonly used in Linux.

Think of it this way:
```text
+-------------------------------------------------+
|                                                 |
|                 Storage device                  |
|               Raw blocks of data                |
|                                                 |
+-------------------------------------------------+
                         |
                         v
+-------------------------------------------------+
|                                                 |
|                Filesystem (ext4)                |
|   Organizes blocks into files and directories   |
|                                                 |
+-------------------------------------------------+
                         |
                         v
+-------------------------------------------------+
|                                                 |
|                    hello.txt                    |
|                   Hello World                   |
|                                                 |
+-------------------------------------------------+
```

### Is a drive the same thing as a disk?
In everyday conversations, people often use *drive*, *disk*, and *storage device* interchangeably. But technically, there are distinctions worth knowing.
| **Term** | **Meaning** |
|----------|-------------|
| Drive | General term for a storage device or storage unit |
| Disk | Often refers to the storage medium or device |
| Block device | Operating-system interface for block-based storage |
| Partition | A logical region of a disk |
| Filesystem | Structure that organizes data |
| Volume | A logical storage unit presented for use |

For example, a Ubuntu VM may have:
```text
/dev/vda
/dev/vdb
```
These are block-device interfaces to virtual disks. They don't necessarly correspond to two physical disks sitting inside a computer. A virtualization platform provides virtual storage devices to the guest operating system.

Now that we know a little bit about storage devices, let's look at how we can proceed with our experiment.

For our experiment, we are not gonna connect a physical device onto our machine since we will using a VM (Virtual machine). Because of that, we need a way to simulate this experiment and that's where *Linus loop devices* come into picture. We will using the *loop* device to simulate our challenge.

# Find all the block devices
First of all we want to see all the available block devices in our machine. To find that, we have to use to command `lsblk` (short for list block devices). When you run the command your may look this:
```text
NAME MAJ:MIN RM SIZE RO TYPE MOUNTPOINTS
vda  253:0    0  80G  0 disk /
```
Let's unpack this.
* Name is the name of the device. In this case `vda`.
* MAJ:MIN is major and minor versions of the disk. Linux uses this find the appropriate device drivers for this disk.
* RM is **removable**. If the value of RM is `0`, it means its not removable. If its `1`, then its removable.
* SIZE is ofcourse the size of the disk.
* RO is Read Only. If the value is `0`, it means we can both read and write to the disk. If its `1`, then its read only.
* TYPE is the device type. In this case, its showing `disk`. There are different types of block devices.
    * `disk` - A whole disk device
    * `part` - A partition of a disk
    * `loop` - A loop device
    * `rom` - Read-only optical device
    * `crypt` - Device-mapper encrypted device
    * `lvm` - Logical volume managed by LVM
    * `raid` - Software RAID device
* MOUNTPOINTS is where is device is mounted in the Linux filetree.

We will look at these things in detail in the later section of the post.

# Creating a loop device
