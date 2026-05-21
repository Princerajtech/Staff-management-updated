#!/usr/bin/env python3
"""
Focused test for storage limit enforcement.
Tests that when an org has storage_limit_gb=0.000001 (~1 byte),
uploading a small file (~50 bytes) returns 402 "Storage limit reached".
"""

import requests
import io
import sys

BASE_URL = "https://org-control-portal.preview.emergentagent.com/api"

def test_storage_limit_enforcement():
    """
    Test storage limit enforcement:
    1. Login as super admin
    2. Find/create test org with storage_limit_gb=0.000001
    3. Login as that org's admin
    4. Create a staff record
    5. Try uploading a small file (~50 bytes) to staff photo
    6. Expected: 402 "Storage limit reached"
    """
    print("\n" + "="*80)
    print("STORAGE LIMIT ENFORCEMENT TEST")
    print("="*80)
    
    # Step 1: Login as super admin
    print("\n[1/6] Logging in as super admin...")
    resp = requests.post(f"{BASE_URL}/super-admin/login", json={
        "email": "owner@prtechsrijan.com",
        "password": "PrTech@2026"
    })
    if resp.status_code != 200:
        print(f"❌ FAILED: Super admin login failed: {resp.status_code} {resp.text}")
        return False
    
    super_token = resp.json().get("access_token") or resp.json().get("token")
    print(f"✅ Super admin logged in")
    
    # Step 2: Find or create test org with tiny storage limit
    print("\n[2/6] Finding/creating test org with storage_limit_gb=0.000001...")
    headers = {"Authorization": f"Bearer {super_token}"}
    
    # List existing orgs
    resp = requests.get(f"{BASE_URL}/super-admin/organizations", headers=headers)
    if resp.status_code != 200:
        print(f"❌ FAILED: Could not list orgs: {resp.status_code} {resp.text}")
        return False
    
    orgs = resp.json()
    test_org = None
    
    # Look for existing test org with tiny storage limit
    for org in orgs:
        if org.get("storage_limit_gb", 0) <= 0.00000001:
            test_org = org
            print(f"✅ Found existing test org: {org['name']} (key: {org['unique_key']})")
            break
    
    # If not found, create one or use an existing one and update it
    if not test_org:
        # Try to find "Test Hospital" or similar
        for org in orgs:
            if "test" in org.get("name", "").lower() and org.get("unique_key") != "GARDENIA":
                test_org = org
                print(f"✅ Found test org to modify: {org['name']} (key: {org['unique_key']})")
                break
        
        # If still not found, create new one
        if not test_org:
            print("Creating new test org...")
            resp = requests.post(f"{BASE_URL}/super-admin/organizations", headers=headers, json={
                "name": "Storage Test Org",
                "admin_email": "admin@storagetest.com",
                "admin_password": "Test@123",
                "plan_id": "starter"
            })
            if resp.status_code != 201:
                print(f"❌ FAILED: Could not create test org: {resp.status_code} {resp.text}")
                return False
            test_org = resp.json()
            print(f"✅ Created new test org: {test_org['name']} (key: {test_org['unique_key']})")
    
    # Update the org to have tiny storage limit
    org_id = test_org["id"]
    org_key = test_org["unique_key"]
    
    print(f"Setting storage_limit_gb to 0.00000001 for org {org_id}...")
    resp = requests.patch(f"{BASE_URL}/super-admin/organizations/{org_id}", headers=headers, json={
        "storage_limit_gb": 0.00000001  # ~10 bytes
    })
    if resp.status_code != 200:
        print(f"❌ FAILED: Could not update storage limit: {resp.status_code} {resp.text}")
        return False
    
    updated_org = resp.json()
    print(f"✅ Updated org storage_limit_gb to {updated_org.get('storage_limit_gb')}")
    print(f"   Org: {updated_org['name']}")
    print(f"   Key: {org_key}")
    
    # Get org details to find admin user
    print(f"Getting org details to find admin user...")
    resp = requests.get(f"{BASE_URL}/super-admin/organizations/{org_id}", headers=headers)
    if resp.status_code != 200:
        print(f"❌ FAILED: Could not get org details: {resp.status_code} {resp.text}")
        return False
    
    org_details = resp.json()
    users = org_details.get("users", [])
    admin_user = None
    for user in users:
        if user.get("role") == "admin":
            admin_user = user
            break
    
    if not admin_user:
        print(f"❌ FAILED: No admin user found for org")
        return False
    
    admin_email = admin_user["email"]
    print(f"   Admin: {admin_email}")
    
    # Step 3: Login as org admin
    print(f"\n[3/6] Logging in as org admin ({admin_email})...")
    
    # First, we need to know the admin password. For newly created orgs, it's Test@123
    # For existing orgs, we might need to reset it
    admin_password = "Test@123"
    
    resp = requests.post(f"{BASE_URL}/auth/login", json={
        "email": admin_email,
        "password": admin_password,
        "org_key": org_key
    })
    
    if resp.status_code != 200:
        print(f"⚠️  Login failed with Test@123, trying Admin@123...")
        admin_password = "Admin@123"
        resp = requests.post(f"{BASE_URL}/auth/login", json={
            "email": admin_email,
            "password": admin_password,
            "org_key": org_key
        })
    
    if resp.status_code != 200:
        print(f"❌ FAILED: Org admin login failed: {resp.status_code} {resp.text}")
        print(f"   Tried: {admin_email} with passwords Test@123 and Admin@123")
        return False
    
    org_token = resp.json().get("access_token") or resp.json().get("token")
    print(f"✅ Org admin logged in")
    
    # Step 4: Create a staff record
    print("\n[4/6] Creating a staff record...")
    org_headers = {"Authorization": f"Bearer {org_token}"}
    
    resp = requests.post(f"{BASE_URL}/staff", headers=org_headers, json={
        "full_name": "Storage Test Staff",
        "email": "staff@storagetest.com",
        "phone": "1234567890",
        "designation": "Tester",
        "branch": "Head",
        "status": "active"
    })
    
    if resp.status_code not in [200, 201]:
        print(f"❌ FAILED: Could not create staff: {resp.status_code} {resp.text}")
        return False
    
    staff = resp.json()
    staff_id = staff["id"]
    print(f"✅ Created staff: {staff.get('full_name', staff.get('name'))} (ID: {staff_id})")
    
    # Step 5: Try uploading a small file (~50 bytes)
    print("\n[5/6] Attempting to upload a small file (~50 bytes) to staff photo...")
    
    # Create a small test file (50 bytes)
    test_file_content = b"X" * 50  # 50 bytes
    files = {
        "file": ("test_photo.jpg", io.BytesIO(test_file_content), "image/jpeg")
    }
    data = {
        "doc_type": "photo"
    }
    
    resp = requests.post(
        f"{BASE_URL}/staff/{staff_id}/upload",
        headers=org_headers,
        files=files,
        data=data
    )
    
    # Step 6: Verify response
    print("\n[6/6] Verifying response...")
    print(f"Response status: {resp.status_code}")
    print(f"Response body: {resp.text}")
    
    if resp.status_code == 402:
        resp_json = resp.json()
        if "storage limit" in resp_json.get("detail", "").lower():
            print("\n" + "="*80)
            print("✅ TEST PASSED: Storage limit enforcement working correctly!")
            print("="*80)
            print(f"Expected: 402 with 'Storage limit reached'")
            print(f"Got: {resp.status_code} with '{resp_json.get('detail')}'")
            return True
        else:
            print("\n" + "="*80)
            print("⚠️  TEST PARTIAL: Got 402 but unexpected message")
            print("="*80)
            print(f"Expected message containing 'storage limit'")
            print(f"Got: {resp_json.get('detail')}")
            return False
    else:
        print("\n" + "="*80)
        print("❌ TEST FAILED: Storage limit NOT enforced!")
        print("="*80)
        print(f"Expected: 402 'Storage limit reached'")
        print(f"Got: {resp.status_code} {resp.text}")
        return False

if __name__ == "__main__":
    try:
        success = test_storage_limit_enforcement()
        sys.exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ TEST ERROR: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
