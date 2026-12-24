import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'
import { deleteProfilePhoto, uploadProfilePhoto } from '@/lib/profilePhotoServer'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
    const session = await auth()
    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null

    if (!file) {
        return NextResponse.json(
            { error: 'No file provided.' },
            { status: 400 }
        )
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
        return NextResponse.json(
            { error: 'File must be an image.' },
            { status: 400 }
        )
    }

    // Validate file size (e.g., 5MB max)
    const MAX_FILE_SIZE = 5 * 1024 * 1024
    if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
            { error: 'File size must be less than 5MB.' },
            { status: 400 }
        )
    }

    try {
        // Get current user to delete old image if it exists
        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true, image: true },
        })

        if (!user) {
            return NextResponse.json({ error: 'User not found.' }, { status: 404 })
        }

        // Convert File to Buffer
        const bytes = await file.arrayBuffer()
        const buffer = Buffer.from(bytes)

        // Upload to Cloudinary
        const imageUrl = await uploadProfilePhoto(buffer)

        // Update user profile with new image URL
        try {
            await prisma.user.update({
                where: { email: session.user.email },
                data: { image: imageUrl },
            })
        } catch (error) {
            // The new image isn't used by any user, so it is removed
            await deleteProfilePhoto(imageUrl).catch(() => { })
            throw error
        }

        // Delete old image from Cloudinary if it exists. Done last, so a failed upload never loses the existing image.
        if (user.image) {
            await deleteProfilePhoto(user.image).catch((error) => {
                // The new image is already saved, so continue if deletion doesn't work
                console.error('Old profile photo deletion error:', error)
            })
        }

        return NextResponse.json({ ok: true, imageUrl })

    } catch (error) {
        console.error('Profile photo upload error:', error)
        return NextResponse.json(
            { error: 'Failed to upload image. Please try again.' },
            { status: 500 }
        )
    }
}

export async function DELETE() {
    const session = await auth()
    if (!session?.user?.email) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    try {
        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true, image: true },
        })

        if (!user) {
            return NextResponse.json({ error: 'User not found.' }, { status: 404 })
        }

        if (!user.image) {
            return NextResponse.json({ error: 'No profile photo to delete.' }, { status: 400 })
        }

        // Delete from Cloudinary
        await deleteProfilePhoto(user.image)

        // Update user
        await prisma.user.update({
            where: { email: session.user.email },
            data: { image: null },
        })

        return NextResponse.json({ ok: true })

    } catch (error) {
        console.error('Profile photo deletion error:', error)
        return NextResponse.json(
            { error: 'Failed to delete image.' },
            { status: 500 }
        )
    }
}